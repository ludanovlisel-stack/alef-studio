export const dynamic = "force-dynamic"
// The AI draft of a whole lesson runs inside a server action on this page
export const maxDuration = 300

import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { emptySchoolContent } from "@/lib/school-lessons"
import { normalizeTrack } from "@/lib/school-curriculum"
import { SchoolLessonEditor } from "@/components/teacher/SchoolLessonEditor"

export const metadata = { title: "Новый урок по школьной программе" }

export default async function NewSchoolLessonPage({ searchParams }: { searchParams: Promise<{ grade?: string; bagrut?: string; track?: string }> }) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const q = await searchParams
  const bagrut = q.bagrut === "1"
  const g = Number(q.grade)
  const grade = Number.isInteger(g) && g >= 1 && g <= 12 ? g : 10
  const last = await db.schoolLesson.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } })
  return (
    <SchoolLessonEditor
      initial={{
        title: "", emoji: "📘", grade: bagrut ? 12 : grade, bagrut, track: bagrut ? normalizeTrack(q.track) : null, topicId: null, topic: "",
        sortOrder: (last?.sortOrder ?? 0) + 10, isActive: true, content: emptySchoolContent(),
      }}
    />
  )
}
