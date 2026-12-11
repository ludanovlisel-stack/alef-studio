import { db } from "@/server/db"
import { studentLessonAccess, type LessonAccess } from "@/server/services/lesson-access"
import { programProgress, type ProgramLessonStatus, type ProgramProgress } from "@/lib/program-progress"

export interface ProgramItem {
  lessonId: string
  /** The student's record of this lesson; a course lesson gets one when the student first opens it */
  assignmentId: string | null
  status: ProgramLessonStatus | null
  open: boolean
}

/**
 * The student's programme, the one source for every progress figure on the site: the published lessons of the
 * active course and the lessons the teacher assigned, in the order the student goes through them
 * (see studentLessonAccess). Lessons the teacher removed, archived, deleted or still drafts are not in it.
 * Each lesson counts once, however many times it is studied again.
 */
export async function loadStudentProgram(
  studentId: string,
  access?: LessonAccess,
): Promise<ProgramProgress & { items: ProgramItem[]; access: LessonAccess }> {
  const acc = access ?? (await studentLessonAccess(studentId))
  const [published, assignments] = await Promise.all([
    db.lesson.findMany({ where: { id: { in: acc.order }, status: "PUBLISHED", deletedAt: null }, select: { id: true } }),
    db.lessonAssignment.findMany({
      where: { studentId, lessonId: { in: acc.order }, status: { not: "SKIPPED" } },
      orderBy: { assignedAt: "asc" },
      select: { id: true, lessonId: true, status: true },
    }),
  ])
  const isPublished = new Set(published.map((l) => l.id))
  const byLesson = new Map<string, (typeof assignments)[number]>()
  for (const a of assignments) if (!byLesson.has(a.lessonId)) byLesson.set(a.lessonId, a)

  const items: ProgramItem[] = acc.order
    .filter((id) => isPublished.has(id))
    .map((lessonId) => {
      const a = byLesson.get(lessonId)
      return {
        lessonId,
        assignmentId: a?.id ?? null,
        status: (a?.status as ProgramLessonStatus | undefined) ?? null,
        open: acc.open.has(lessonId),
      }
    })
  return { items, access: acc, ...programProgress(items) }
}
