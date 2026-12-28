export const dynamic = "force-dynamic"

import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { SchoolLessonsList } from "@/components/school/SchoolLessonsList"
import { schoolLessonsForStudent } from "@/server/services/school-lessons"

export const metadata = { title: "Школа и багрут" }

export default async function StudentSchoolPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true, schoolGrade: true, bagrutTrack: true, schoolProgress: { select: { lessonId: true, bestScore: true, playedCount: true } } },
  })
  if (!student) redirect("/student/setup")

  return <SchoolLessonsList student={student} lessons={await schoolLessonsForStudent(student)} />
}
