import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { id } = await params
  const { title, content, tags } = await req.json()

  const note = await db.note.updateMany({
    where: { id, authorId: session.user.id, deletedAt: null },
    data: { title: title ?? undefined, content: content ?? undefined, tags: tags ?? undefined },
  })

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
