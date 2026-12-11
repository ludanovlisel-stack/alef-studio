export type ProgramLessonStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED"

export interface ProgramProgress {
  /** Lessons of the programme passed at least once */
  completed: number
  /** Lessons in the programme now */
  total: number
  /** 0–100; 100 only when every lesson is passed */
  percent: number
  /** Every lesson of a non-empty programme is passed */
  allDone: boolean
}

/**
 * The programme from database rows, for pages that list many students and cannot work out each one's
 * opening days: the published lessons of the active course plus the lessons assigned to the student,
 * without lessons the teacher removed (SKIPPED) and without drafts, archived or deleted lessons.
 * The same lessons as the student's own cabinet counts (loadStudentProgram).
 */
export function programFromRows(
  courseLessonIds: ReadonlyArray<string>,
  assignments: ReadonlyArray<{ lessonId: string; status: string; lesson: { status: string; deletedAt: Date | null } }>,
): ProgramProgress {
  const removed = new Set(assignments.filter((a) => a.status === "SKIPPED").map((a) => a.lessonId))
  const assigned = assignments.filter((a) => a.status !== "SKIPPED" && a.lesson.status === "PUBLISHED" && !a.lesson.deletedAt)
  const status = new Map(assigned.map((a) => [a.lessonId, a.status]))
  const ids = new Set([...courseLessonIds.filter((id) => !removed.has(id)), ...assigned.map((a) => a.lessonId)])
  return programProgress([...ids].map((lessonId) => ({ lessonId, status: status.get(lessonId) ?? null })))
}

/**
 * How far a student is through their programme: passed lessons out of the lessons in it now.
 * A lesson counts once, however many times it is passed again; an empty programme is 0%.
 * Rounding never shows 100% while a lesson is left (199 of 200 is 99%).
 */
export function programProgress(items: ReadonlyArray<{ lessonId: string; status: string | null }>): ProgramProgress {
  const all = new Set(items.map((i) => i.lessonId))
  const done = new Set(items.filter((i) => i.status === "COMPLETED").map((i) => i.lessonId))
  const total = all.size
  const completed = done.size
  const allDone = total > 0 && completed === total
  const raw = total ? Math.round((completed / total) * 100) : 0
  return { completed, total, allDone, percent: allDone ? 100 : Math.min(raw, 99) }
}
