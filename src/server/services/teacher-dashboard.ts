import { db } from "@/server/db"
import { getLevelLabel } from "@/lib/utils"
import type { TeacherHomeData, TeacherGroup } from "@/components/dashboard/TeacherHome"
import { israelIso } from "@/lib/israel-time"

/**
 * Everything the teacher's home screen shows, read for one teacher profile.
 * `group` narrows the students to children or adults (20+), as the filter on the page does.
 */
export async function loadTeacherHome(teacherId: string, group: TeacherGroup): Promise<TeacherHomeData> {
  const now = new Date()
  const ageFilter = group === "adults" ? false : group === "children" ? true : null
  const studentWhere = {
    teacherId,
    isActive: true,
    archivedAt: null,
    ...(ageFilter !== null ? { isMinor: ageFilter } : {}),
  }

  // The week starts on Sunday, as in Israel — counted on the Israeli calendar, not on the server's (UTC) one
  const ilDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" })
  const shift = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
  const today = ilDay(now)
  const weekStartDay = shift(today, -new Date(`${today}T12:00:00Z`).getUTCDay())
  const weekStart = new Date(israelIso(`${weekStartDay}T00:00`))

  const [studentsCount, upcomingEvents, recentAssignments, currentAssignment, completedThisWeek, toReview, newInquiries] =
    await Promise.all([
      db.studentProfile.count({ where: studentWhere }),
      db.calendarEvent.findMany({
        where: { status: "SCHEDULED", startAt: { gte: now }, student: studentWhere },
        include: { student: { select: { firstName: true, lastName: true } } },
        orderBy: { startAt: "asc" },
        take: 6,
      }),
      db.lessonAssignment.findMany({
        // Lessons the teacher took out of a programme (SKIPPED) are not «recent lessons» any more
        where: { student: studentWhere, status: { not: "SKIPPED" } },
        include: {
          student: { select: { firstName: true, lastName: true } },
          lesson: { select: { titleRu: true } },
        },
        orderBy: { assignedAt: "desc" },
        take: 8,
      }),
      // Current lesson = the latest in-progress assignment across the teacher's students
      db.lessonAssignment.findFirst({
        where: { status: "IN_PROGRESS", student: studentWhere },
        include: {
          lesson: { select: { titleRu: true, titleHe: true, durationMinutes: true, level: true, id: true } },
          student: { select: { firstName: true } },
        },
        orderBy: { assignedAt: "desc" },
      }),
      db.lessonAssignment.count({ where: { status: "COMPLETED", completedAt: { gte: weekStart }, student: studentWhere } }),
      db.homeworkAssignment.count({ where: { status: "SUBMITTED", student: studentWhere } }),
      db.inquiry.count({ where: { status: "NEW" } }),
    ])

  const weekDays = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"].map((label, i) => {
    const day = shift(weekStartDay, i)
    const hasLesson = upcomingEvents.some((e) => ilDay(e.startAt) === day)
    return { label, date: Number(day.slice(8)), today: day === today, past: day < today, hasLesson }
  })

  return {
    group,
    studentsCount,
    week: { done: completedThisWeek, goal: 3 },
    weekDays,
    toReview,
    newInquiries,
    nextEvent: upcomingEvents[0]
      ? { iso: upcomingEvents[0].startAt.toISOString(), studentName: upcomingEvents[0].student.firstName }
      : null,
    current: currentAssignment
      ? {
          lessonId: currentAssignment.lesson.id,
          title: currentAssignment.lesson.titleRu,
          titleHe: currentAssignment.lesson.titleHe,
          studentName: currentAssignment.student.firstName,
          durationMinutes: currentAssignment.lesson.durationMinutes,
          levelLabel: getLevelLabel(currentAssignment.lesson.level),
        }
      : null,
    schedule: upcomingEvents.map((e) => ({
      id: e.id,
      studentName: `${e.student.firstName} ${e.student.lastName}`.trim(),
      iso: e.startAt.toISOString(),
      minutes: Math.round((e.endAt.getTime() - e.startAt.getTime()) / 60000),
    })),
    recent: recentAssignments.map((a) => ({
      id: a.id,
      lessonId: a.lessonId,
      title: a.lesson.titleRu,
      studentName: `${a.student.firstName} ${a.student.lastName}`.trim(),
      completed: !!a.completedAt,
    })),
  }
}
