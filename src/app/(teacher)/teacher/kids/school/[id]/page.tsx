export const dynamic = "force-dynamic"
// The AI draft of a whole lesson runs inside a server action on this page
export const maxDuration = 300

import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { toSchoolLessonData } from "@/server/services/school-lessons"
import { SchoolLessonEditor } from "@/components/teacher/SchoolLessonEditor"

export const metadata = { title: "Урок по школьной программе" }

export default async function EditSchoolLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const { id } = await params
  const row = await db.schoolLesson.findUnique({ where: { id } })
  if (!row) notFound()
  const l = toSchoolLessonData(row)
  return <SchoolLessonEditor initial={{ id: l.id, title: l.title, emoji: l.emoji, grade: l.grade, bagrut: l.bagrut, track: l.track, topicId: l.topicId, topic: l.topic, sortOrder: l.sortOrder, isActive: l.isActive, content: l.content }} />
}
