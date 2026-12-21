import { NextRequest, NextResponse, after } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { notifyEventNote } from "@/server/services/note-notify"
import { deleteGoogleEvent, updateGoogleEvent } from "@/lib/google-calendar"

/** Mirror a change into the teacher's Google Calendar; the site stays right even if Google fails */
async function syncGoogle(userId: string, googleEventId: string | null, change: "delete" | { start?: Date; end?: Date; title?: string }) {
  if (!googleEventId) return
  try {
    if (change === "delete") await deleteGoogleEvent(userId, googleEventId)
    else await updateGoogleEvent(userId, googleEventId, change)
  } catch (e) {
    console.error("[events] google sync", e)
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { id } = await params
  const { title, startAt, endAt, status, teacherNote } = await req.json()
  // Wrong values get a clear refusal instead of a server error
  const bad = (v: unknown) => v !== undefined && Number.isNaN(new Date(v as string).getTime())
  if (bad(startAt) || bad(endAt)) return NextResponse.json({ error: "Неверная дата" }, { status: 400 })
  if (startAt !== undefined && endAt !== undefined && new Date(endAt) <= new Date(startAt))
    return NextResponse.json({ error: "Конец занятия должен быть позже начала" }, { status: 400 })
  if (status !== undefined && !["SCHEDULED", "COMPLETED", "CANCELLED", "RESCHEDULED"].includes(status))
    return NextResponse.json({ error: "Неверный статус" }, { status: 400 })

  const before = await db.calendarEvent.findFirst({ where: { id, student: { teacher: { userId: session.user.id } } } })
  if (!before) return NextResponse.json({ ok: true, count: 0 })

  const event = await db.calendarEvent.updateMany({
    where: { id, student: { teacher: { userId: session.user.id } } },
    data: {
      ...(title !== undefined ? { title } : {}),
      ...(startAt !== undefined ? { startAt: new Date(startAt) } : {}),
      ...(endAt !== undefined ? { endAt: new Date(endAt) } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(teacherNote !== undefined ? { teacherNote } : {}),
    },
  })

  if (typeof teacherNote === "string" && teacherNote.trim() && teacherNote.trim() !== (before.teacherNote ?? "").trim()) {
    after(() => notifyEventNote(id))
  }

  if (status === "CANCELLED" && before.status !== "CANCELLED") {
    await syncGoogle(session.user.id, before.googleEventId, "delete")
    await db.calendarEvent.update({ where: { id }, data: { googleEventId: null } })
  } else if (startAt !== undefined || endAt !== undefined) {
    await syncGoogle(session.user.id, before.googleEventId, {
      ...(startAt !== undefined ? { start: new Date(startAt) } : {}),
      ...(endAt !== undefined ? { end: new Date(endAt) } : {}),
    })
  }

  return NextResponse.json({ ok: true, count: event.count })
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { id } = await params

  const before = await db.calendarEvent.findFirst({ where: { id, student: { teacher: { userId: session.user.id } } } })
  if (before) await syncGoogle(session.user.id, before.googleEventId, "delete")
  await db.calendarEvent.deleteMany({
    where: { id, student: { teacher: { userId: session.user.id } } },
  })

  return NextResponse.json({ ok: true })
}
