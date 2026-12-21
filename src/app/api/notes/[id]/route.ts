import { NextRequest, NextResponse, after } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { notifySharedNote, SHARED_NOTE_TYPES } from "@/server/services/note-notify"

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { id } = await params
  const { title, content, tags } = await req.json()

  const before = await db.note.findFirst({ where: { id, authorId: session.user.id, deletedAt: null }, select: { type: true, studentId: true } })
  const isShared = !!before?.studentId && SHARED_NOTE_TYPES.includes(before.type)
  const note = await db.note.updateMany({
    where: { id, authorId: session.user.id, deletedAt: null },
    data: { title: title ?? undefined, content: content ?? undefined, tags: tags ?? undefined, ...(before ? { isShared } : {}) },
  })
  if (note.count && isShared) after(() => notifySharedNote(id, "edited"))

  return NextResponse.json({ ok: true, count: note.count })
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { id } = await params

  await db.note.updateMany({
    where: { id, authorId: session.user.id },
    data: { deletedAt: new Date() },
  })

  return NextResponse.json({ ok: true })
}
