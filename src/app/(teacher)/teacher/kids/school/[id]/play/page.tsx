export const dynamic = "force-dynamic"

import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { newSessionId } from "@/lib/practice"
import { schoolLessonLabel } from "@/lib/school-lessons"
import { toSchoolLessonData } from "@/server/services/school-lessons"
import { SchoolLessonPlayer } from "@/components/school/SchoolLessonPlayer"

export const metadata = { title: "Проверка урока" }

/** The teacher goes through the lesson as the student sees it; nothing is saved */
export default async function PlaySchoolLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const { id } = await params
  const row = await db.schoolLesson.findUnique({ where: { id } })
  if (!row) notFound()
  const l = toSchoolLessonData(row)
  return (
    <div className="lx-classic min-h-full rounded-[24px] bg-gradient-to-b from-slate-100 to-sky-50">
      <SchoolLessonPlayer key={newSessionId()} lesson={{ id: l.id, title: l.title, emoji: l.emoji, label: schoolLessonLabel(l) }} content={l.content} preview backHref="/teacher/kids" />
    </div>
  )
}
