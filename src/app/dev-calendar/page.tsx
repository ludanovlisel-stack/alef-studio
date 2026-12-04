// TEMPORARY preview of the calendar and the teacher's side panel for local design work. Delete before merge.
export const dynamic = "force-dynamic"

import { notFound } from "next/navigation"
import { db } from "@/server/db"
import { getLevelLabel } from "@/lib/utils"
import { AppShell } from "@/components/layout/AppShell"
import { CalendarView } from "@/components/calendar/CalendarView"
import { BookingSettings } from "@/components/calendar/BookingSettings"
import { TeacherProgramSidebar } from "@/components/shell/TeacherProgramSidebar"

export default async function DevCalendar() {
  if (process.env.NODE_ENV === "production") notFound()
  const now = new Date()
  const teacher = await db.teacherProfile.findFirst({ orderBy: { isDemo: "desc" }, select: { id: true, userId: true } })
  const [students, lessons, courses] = await Promise.all([
    db.studentProfile.findMany({
      where: { teacherId: teacher?.id, archivedAt: null },
      select: { id: true, firstName: true, lastName: true, currentLevel: true },
    }),
    db.lesson.findMany({ where: { authorId: teacher?.userId, deletedAt: null }, take: 12, select: { id: true, titleRu: true, level: true, status: true } }),
    db.course.findMany({ where: { deletedAt: null }, select: { id: true, titleRu: true, level: true, _count: { select: { lessons: true } } } }),
  ])
  return (
    <AppShell
      role="teacher"
      displayName="Тестовый"
      sidebar={
        <TeacherProgramSidebar
          data={{
            firstName: "Тестовый",
            students: students.map((s) => ({ id: s.id, name: `${s.firstName} ${s.lastName}`.trim(), level: s.currentLevel, levelLabel: getLevelLabel(s.currentLevel), activeLessons: 1 })),
            lessons: lessons.map((l) => ({ id: l.id, title: l.titleRu, levelLabel: getLevelLabel(l.level), status: l.status })),
            courses: courses.map((c) => ({ id: c.id, title: c.titleRu, levelLabel: getLevelLabel(c.level), lessons: c._count.lessons })),
            homeworkToReview: 2,
          }}
        />
      }
    >
      <div className="space-y-6">
        <div className="p-6 pb-0">
          <BookingSettings windows={[]} google={null} />
        </div>
        <CalendarView students={students} initialYear={now.getFullYear()} initialMonth={now.getMonth()} />
      </div>
    </AppShell>
  )
}
