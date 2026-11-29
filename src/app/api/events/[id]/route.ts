import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { id } = await params
  const { title, startAt, endAt, status, teacherNote } = await req.json()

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

  return NextResponse.json({ ok: true, count: event.count })
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { id } = await params

  await db.calendarEvent.deleteMany({
    where: { id, student: { teacher: { userId: session.user.id } } },
  })

  return NextResponse.json({ ok: true })
}
