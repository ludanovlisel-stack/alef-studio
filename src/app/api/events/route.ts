import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"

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

  return NextResponse.json({ events })
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { studentId, title, type, startAt, endAt, teacherNote } = await req.json()
  if (!studentId || !title || !startAt || !endAt) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 })
  }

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

  return NextResponse.json({ event }, { status: 201 })
}
