import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { isDemoTeacherUser } from "@/server/services/demo"

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  // With its answer key: the teacher's editor only, never a student
  if (session?.user?.role !== "TEACHER") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { id } = await params
  const exercise = await db.exercise.findUnique({ where: { id }, include: { lesson: { select: { authorId: true } } } })
  if (!exercise) return NextResponse.json({ error: "Not found" }, { status: 404 })
  // The test cabinet sees the answers of its own lessons only (and of the shared practice tasks)
  if (exercise.lesson && exercise.lesson.authorId !== session.user.id && (await isDemoTeacherUser(session.user.id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  return NextResponse.json({ exercise })
}
