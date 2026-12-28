export const dynamic = "force-dynamic"

import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { newSessionId } from "@/lib/practice"
import { studentLessonLabel, toSchoolLessonData } from "@/server/services/school-lessons"
import { SchoolLessonPlayer } from "@/components/school/SchoolLessonPlayer"

export const metadata = { title: "Урок" }

export default async function StudentSchoolLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const { id } = await params
  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id }, select: { id: true, schoolGrade: true, bagrutTrack: true } })
  if (!student) redirect("/student/setup")
  const [row, progress] = await Promise.all([
    db.schoolLesson.findUnique({ where: { id } }),
    db.schoolLessonProgress.findUnique({ where: { studentId_lessonId: { studentId: student.id, lessonId: id } }, select: { bestScore: true } }),
  ])
  if (!row || !row.isActive) notFound()
  const l = toSchoolLessonData(row)
  return (
    <SchoolLessonPlayer
      key={newSessionId()}
      lesson={{ id: l.id, title: l.title, emoji: l.emoji, label: studentLessonLabel(l, student) || "Школьный урок" }}
      content={l.content}
      bestScore={progress?.bestScore ?? 0}
      backHref="/student/school"
    />
  )
}
