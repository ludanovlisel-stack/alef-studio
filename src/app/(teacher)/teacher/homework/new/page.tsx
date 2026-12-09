export const dynamic = "force-dynamic"
// The AI draft of a homework takes about a minute
export const maxDuration = 300

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { NewHomeworkForm } from "@/components/teacher/NewHomeworkForm"

export const metadata = { title: "Новое задание" }

export default async function NewHomeworkPage({ searchParams }: { searchParams: Promise<{ studentId?: string }> }) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) redirect("/login")

  const students = await db.studentProfile.findMany({
    where: { teacherId: teacher.id, archivedAt: null },
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  })

  if (students.length === 0) redirect("/teacher/students/new")

  const lessons = await db.lesson.findMany({
    where: { authorId: session.user.id, status: "PUBLISHED" },
    select: { id: true, titleRu: true, level: true },
    orderBy: { titleRu: "asc" },
  })

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Новое задание</h1>
        <p className="text-small text-muted-foreground mt-1">Назначьте домашнее задание ученику</p>
      </div>
      <NewHomeworkForm
        students={students.map((s) => ({
          id: s.id,
          name: s.user.name ?? s.user.email,
        }))}
        lessons={lessons}
        initialStudentId={(await searchParams).studentId}
      />
    </div>
  )
}
