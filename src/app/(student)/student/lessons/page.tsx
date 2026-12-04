export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { loadLessonsList } from "@/server/services/student-route"
import { LessonRoute } from "@/components/student/LessonRoute"

export default async function StudentLessonsPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const studentProfile = await db.studentProfile.findUnique({ where: { userId: session.user.id } })
  if (!studentProfile) redirect("/student/setup")

  // The student's programme in order; lessons open on the days of the classes
  const { lessons, openCount } = await loadLessonsList(studentProfile.id)

  return (
    <div className="p-4 sm:p-7">
      <header className="mx-auto mb-2 max-w-3xl">
        <h1 className="text-[38px] text-lx-text sm:text-[44px]">Мои уроки</h1>
        <p className="mt-1 text-sm text-lx-muted">
          Открыто уроков: {openCount} из {lessons.length}. Новый урок открывается в день занятия
        </p>
      </header>
      <LessonRoute lessons={lessons} prefKey="lessons-view" defaultView="list" />
    </div>
  )
}
