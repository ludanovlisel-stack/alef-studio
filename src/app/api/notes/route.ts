import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"

export async function GET(req: NextRequest) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { searchParams } = new URL(req.url)
  const studentId = searchParams.get("studentId") || undefined
  const type = searchParams.get("type") || undefined

  const notes = await db.note.findMany({
    where: {
      authorId: session.user.id,
      deletedAt: null,
      ...(studentId ? { studentId } : {}),
      ...(type ? { type: type as any } : {}),
    },
    include: {
      student: { select: { firstName: true, lastName: true } },
    },
    orderBy: { createdAt: "desc" },
  })

  return NextResponse.json({ notes })
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { title, content, studentId, type, tags } = await req.json()
  if (!content || !type) return NextResponse.json({ error: "Missing fields" }, { status: 400 })
  // A note about a student is shown in that student's cabinet: only the teacher's own students
  if (studentId) {
    const own = await db.studentProfile.findFirst({ where: { id: studentId, teacher: { userId: session.user.id } }, select: { id: true } })
    if (!own) return NextResponse.json({ error: "Student not found" }, { status: 404 })
  }

  const note = await db.note.create({
    data: {
      authorId: session.user.id,
      title: title || null,
      content,
      studentId: studentId || null,
      type,
      tags: tags || [],
    },
    include: { student: { select: { firstName: true, lastName: true } } },
  })

  return NextResponse.json({ note }, { status: 201 })
}
