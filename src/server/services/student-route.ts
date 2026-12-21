import { db } from "@/server/db"
import { getLevelLabel } from "@/lib/utils"
import { closedLabel, coveredLabel, studentLessonAccess } from "@/server/services/lesson-access"
import type { RouteLesson } from "@/components/student/LessonRoute"
import { loadStudentProgram } from "@/server/services/student-program"

/** The student's programme as the route shows it: its lessons in order (see loadStudentProgram), with what is open */
export async function loadProgramRoute(studentId: string) {
  const [student, programLessons] = await Promise.all([
    db.studentProfile.findUnique({
      where: { id: studentId },
      include: { studyPrograms: { where: { isActive: true }, orderBy: { startDate: "asc" }, take: 1 } },
    }),
    loadStudentProgram(studentId),
  ])
  if (!student) return null

  const { access } = programLessons
  const details = await db.lesson.findMany({
    where: { id: { in: programLessons.items.map((i) => i.lessonId) } },
    select: { id: true, titleRu: true, level: true, durationMinutes: true, descriptionRu: true },
  })
  const byId = new Map(details.map((l) => [l.id, l]))
  const assignments = programLessons.items.flatMap((i) => {
    const lesson = byId.get(i.lessonId)
    return lesson ? [{ status: i.status, lesson }] : []
  })
  const firstNotDone = assignments.findIndex((a) => a.status !== "COMPLETED")
  const program = student.studyPrograms[0]

  const lessons: RouteLesson[] = assignments.map((a, idx) => {
    const open = access.open.has(a.lesson.id)
    const done = a.status === "COMPLETED"
    return {
      id: a.lesson.id,
      index: idx + 1,
      title: a.lesson.titleRu,
      description: a.lesson.descriptionRu,
      level: getLevelLabel(a.lesson.level),
      minutes: a.lesson.durationMinutes,
      state: !open ? "closed" : done ? "done" : idx === firstNotDone || a.status === "IN_PROGRESS" ? "current" : "open",
      open,
      note: open ? null : closedLabel(access, a.lesson.id),
      covered: coveredLabel(access, a.lesson.id),
    }
  })

  return {
    lessons,
    completed: programLessons.completed,
    total: programLessons.total,
    percent: programLessons.percent,
    program: program
      ? {
          title: program.title,
          level: getLevelLabel(program.level),
          lessonsPerWeek: program.lessonsPerWeek,
          minutesPerLesson: program.minutesPerLesson,
          startDate: program.startDate ? program.startDate.toISOString() : null,
          goals: program.goals,
        }
      : null,
  }
}

/** The lessons page: the published lessons of the programme in order; a new one opens on the day of the class */
export async function loadLessonsList(studentId: string) {
  const access = await studentLessonAccess(studentId)
  const [lessonRows, completedRows] = await Promise.all([
    db.lesson.findMany({ where: { id: { in: access.order }, status: "PUBLISHED", deletedAt: null } }),
    db.lessonAssignment.findMany({ where: { studentId, status: "COMPLETED" }, select: { lessonId: true } }),
  ])
  const byId = new Map(lessonRows.map((l) => [l.id, l]))
  const completed = new Set(completedRows.map((a) => a.lessonId))
  const ordered = access.order.flatMap((id) => {
    const lesson = byId.get(id)
    return lesson ? [lesson] : []
  })
  const firstOpenNotDone = ordered.findIndex((l) => access.open.has(l.id) && !completed.has(l.id))

  const lessons: RouteLesson[] = ordered.map((l, idx) => {
    const open = access.open.has(l.id)
    return {
      id: l.id,
      index: idx + 1,
      title: l.titleRu,
      description: l.descriptionRu,
      level: getLevelLabel(l.level, "ru"),
      minutes: l.durationMinutes,
      state: !open ? "closed" : completed.has(l.id) ? "done" : idx === firstOpenNotDone ? "current" : "open",
      open,
      note: open ? null : closedLabel(access, l.id),
      covered: coveredLabel(access, l.id),
    }
  })
  return { lessons, openCount: lessons.filter((l) => l.state !== "closed").length }
}
