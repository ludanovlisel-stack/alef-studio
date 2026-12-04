import { db } from "@/server/db"
import { asLessonMaterial } from "@/lib/lesson-method"
import { questionText } from "@/lib/exercise-gen"

/**
 * Words of the lessons that come before this one, for the new lesson's warm-up:
 * the previous lessons of its course, or else the teacher's latest earlier lessons of the same level.
 */
export async function earlierLessonWords(lessonId: string, max = 15): Promise<string[]> {
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    select: { createdAt: true, authorId: true, level: true, coursePositions: { select: { courseId: true, position: true }, take: 1 } },
  })
  if (!lesson) return []
  const pos = lesson.coursePositions[0]
  const earlier = pos
    ? (await db.lessonCoursePosition.findMany({
        where: { courseId: pos.courseId, position: { lt: pos.position } },
        orderBy: { position: "desc" },
        take: 3,
        select: { lesson: { select: { aiContext: true, deletedAt: true } } },
      })).map((p) => p.lesson).filter((l) => !l.deletedAt)
    : await db.lesson.findMany({
        where: { authorId: lesson.authorId, level: lesson.level, deletedAt: null, createdAt: { lt: lesson.createdAt }, id: { not: lessonId } },
        orderBy: { createdAt: "desc" },
        take: 3,
        select: { aiContext: true },
      })
  const words = new Map<string, string>()
  for (const l of earlier) {
    for (const w of asLessonMaterial(l.aiContext)?.vocabulary ?? []) {
      if (w.he && !words.has(w.he)) words.set(w.he, `${w.he} (${w.ru})`)
    }
  }
  return [...words.values()].slice(0, max)
}

/** The lesson's current exercises as «title: question», so a new batch of exercises does not repeat them */
export async function existingExercises(lessonId: string): Promise<string[]> {
  const list = await db.exercise.findMany({
    where: { lessonId, isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { titleRu: true, content: true },
  })
  return list.map((e) => `${e.titleRu ?? "Упражнение"}: ${questionText(e.content).slice(0, 160)}`)
}
