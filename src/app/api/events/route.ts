import { NextRequest, NextResponse, after } from "next/server"
import { notifyEventNote } from "@/server/services/note-notify"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { createGoogleEvent, eventStudent, isClassEvent, listGoogleEvents } from "@/lib/google-calendar"

export async function GET(req: NextRequest) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) return NextResponse.json({ events: [] })

  const { searchParams } = new URL(req.url)
  const year = parseInt(searchParams.get("year") ?? String(new Date().getFullYear()))
  const month = parseInt(searchParams.get("month") ?? String(new Date().getMonth()))

  const start = new Date(year, month, 1)
  const end = new Date(year, month + 1, 0, 23, 59, 59)

  const events = await db.calendarEvent.findMany({
    where: {
      startAt: { gte: start, lte: end },
      student: { teacherId: teacher.id },
    },
    include: {
      student: { select: { firstName: true, lastName: true } },
    },
    orderBy: { startAt: "asc" },
  })

  // Her Google Calendar too: lessons she keeps there show up here, read-only.
  // Events the site itself wrote to Google are already in the list above.
  let google: Array<{ id: string; title: string; start: string; end: string; meetLink: string | null; htmlLink: string | null; studentName: string | null; isClass: boolean }> = []
  let googleError: string | null = null
  let googleConnected = false
  try {
    const items = await listGoogleEvents(session.user.id, start, end)
    if (items) {
      googleConnected = true
      const fromSite = new Set(events.map((e) => e.googleEventId).filter(Boolean))
      const students = (await db.studentProfile.findMany({
        where: { teacherId: teacher.id, user: { deletedAt: null } },
        orderBy: { createdAt: "asc" },
        select: { firstName: true, lastName: true, user: { select: { email: true } } },
      })).map((s) => ({ firstName: s.firstName, lastName: s.lastName, email: s.user.email }))
      // Everything she has in Google, so no student is put on a busy time; classes are told apart from her own plans.
      // The same rule opens the student's lessons
      google = items.filter((i) => !fromSite.has(i.id)).map(({ attendees, ...i }) => {
        const st = eventStudent({ title: i.title, attendees, meetLink: i.meetLink }, students)
        return { ...i, studentName: st ? `${st.firstName} ${st.lastName}`.trim() : null, isClass: !!st || isClassEvent(i) }
      })
    }
  } catch (e) {
    googleError = e instanceof Error && !e.message.startsWith("calendar_") ? e.message : "Не удалось прочитать Google Календарь — подключите его заново в настройках"
  }

  return NextResponse.json({ events, google, googleConnected, googleError })
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { studentId, title, type, startAt, endAt, teacherNote } = await req.json()
  if (!studentId || !title || !startAt || !endAt) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 })
  }
  const start = new Date(startAt), end = new Date(endAt)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return NextResponse.json({ error: "Неверная дата" }, { status: 400 })
  if (end <= start) return NextResponse.json({ error: "Конец занятия должен быть позже начала" }, { status: 400 })
  if (type !== undefined && !["LESSON", "MAKEUP", "TRIAL", "HOLIDAY", "OTHER"].includes(type)) return NextResponse.json({ error: "Неверный тип" }, { status: 400 })

  const student = await db.studentProfile.findFirst({ where: { id: studentId, teacher: { userId: session.user.id } } })
  if (!student) return NextResponse.json({ error: "Student not found" }, { status: 404 })

  const event = await db.calendarEvent.create({
    data: {
      studentId,
      title,
      type: type ?? "LESSON",
      startAt: new Date(startAt),
      endAt: new Date(endAt),
      teacherNote: teacherNote || null,
    },
    include: { student: { select: { firstName: true, lastName: true } } },
  })

  // Lessons the teacher adds here go into her Google Calendar too, so booking sees them as busy everywhere
  if ((event.type === "LESSON" || event.type === "MAKEUP" || event.type === "TRIAL") && event.status === "SCHEDULED") {
    try {
      const googleEventId = await createGoogleEvent(session.user.id, {
        title: `${event.title}: ${event.student.firstName} ${event.student.lastName}`.trim(), start: event.startAt, end: event.endAt,
      })
      if (googleEventId) await db.calendarEvent.update({ where: { id: event.id }, data: { googleEventId } })
    } catch (e) {
      console.error("[events] google create", e)
    }
  }

  if (event.teacherNote?.trim()) after(() => notifyEventNote(event.id))
  return NextResponse.json({ event }, { status: 201 })
}
