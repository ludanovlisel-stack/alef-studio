import type { HebrewLevel, Prisma } from "@prisma/client"
import { z } from "zod"
import { db } from "@/server/db"
import { studentLessonAccess } from "@/server/services/lesson-access"
import { OWN_HE_MAX, OWN_RU_MAX, OWN_TAG, hasHebrew, lessonTag, plainHe, type OwnWord } from "@/lib/own-words"

const MAX_OWN = 1500

/** The student's own cards: only they see them */
export const ownCards = (studentId: string): Prisma.FlashcardWhereInput => ({
  lessonId: null,
  tags: { has: OWN_TAG },
  progress: { some: { studentId } },
})

/** Every card the student may study: the words of the open lessons and the words they saved themselves */
export const studentCards = (studentId: string, openLessonIds: string[]): Prisma.FlashcardWhereInput => ({
  isActive: true,
  OR: [{ lessonId: { in: openLessonIds } }, ownCards(studentId)],
})

const wordSchema = z.object({
  he: z.string().trim().min(1).max(OWN_HE_MAX).refine(hasHebrew),
  ru: z.string().trim().min(1).max(OWN_RU_MAX),
  exampleHe: z.string().trim().max(400).optional(),
  exampleRu: z.string().trim().max(400).optional(),
  lessonId: z.string().max(60).optional(),
})

export type WordInput = z.input<typeof wordSchema>
export type SaveResult = { success: true; word: OwnWord; already: boolean } | { success: false; error: string }
type Student = { id: string; currentLevel: HebrewLevel }

/** Saves a word into the student's own cards; it comes up for review at once */
export async function saveWord(student: Student, input: WordInput): Promise<SaveResult> {
  const parsed = wordSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: "Проверьте слово на иврите и перевод" }
  const { he, ru, exampleHe, exampleRu, lessonId } = parsed.data

  const own = await db.flashcard.findMany({ where: ownCards(student.id), select: { id: true, wordHe: true, translationRu: true } })
  const same = own.find((c) => plainHe(c.wordHe) === plainHe(he) && c.translationRu.toLowerCase() === ru.toLowerCase())
  if (same) return { success: true, already: true, word: { id: same.id, he: same.wordHe, ru: same.translationRu } }
  if (own.length >= MAX_OWN) return { success: false, error: "Своих слов уже очень много. Удалите выученные и попробуйте снова" }

  // The word remembers its lesson only when that lesson is open to the student
  const fromLesson = lessonId && (await studentLessonAccess(student.id)).open.has(lessonId)
    ? await db.lesson.findUnique({ where: { id: lessonId }, select: { id: true, level: true } })
    : null

  const card = await db.flashcard.create({
    data: {
      wordHe: he,
      // The word stays as it stands in the lesson: the vowel signs are neither added nor dropped
      wordHeVowels: /[\u05B0-\u05BC\u05C1\u05C2\u05C7]/.test(he) ? he : null,
      translationRu: ru,
      exampleHe: exampleHe || null,
      exampleRu: exampleRu || null,
      level: fromLesson?.level ?? student.currentLevel,
      tags: [OWN_TAG, ...(fromLesson ? [lessonTag(fromLesson.id)] : [])],
      progress: { create: { studentId: student.id } },
    },
    select: { id: true, wordHe: true, translationRu: true },
  })
  return { success: true, already: false, word: { id: card.id, he: card.wordHe, ru: card.translationRu } }
}

/** A word that already is a card of an open lesson: put it first in line for review */
export async function keepWord(student: Student, flashcardId: string): Promise<{ success: boolean; error?: string }> {
  if (typeof flashcardId !== "string" || !flashcardId) return { success: false, error: "Карточка не найдена" }
  const open = [...(await studentLessonAccess(student.id)).open]
  const card = await db.flashcard.count({ where: { id: flashcardId, isActive: true, lessonId: { in: open } } })
  if (!card) return { success: false, error: "Карточка не найдена" }
  await db.flashcardProgress.upsert({
    where: { studentId_flashcardId: { studentId: student.id, flashcardId } },
    create: { studentId: student.id, flashcardId },
    update: { dueDate: new Date() },
  })
  return { success: true }
}

export async function removeWord(student: Student, flashcardId: string): Promise<{ success: boolean; error?: string }> {
  if (typeof flashcardId !== "string" || !flashcardId) return { success: false, error: "Слово не найдено" }
  const card = await db.flashcard.findFirst({ where: { ...ownCards(student.id), id: flashcardId }, select: { id: true } })
  if (!card) return { success: false, error: "Слово не найдено" }
  await db.$transaction([
    db.flashcardProgress.deleteMany({ where: { flashcardId: card.id } }),
    db.flashcard.delete({ where: { id: card.id } }),
  ])
  return { success: true }
}

/** The translation the studio's lessons already give this word, or null. No AI: only the teacher's own cards */
export async function findTranslation(he: string): Promise<string | null> {
  if (typeof he !== "string" || he.length > OWN_HE_MAX || !hasHebrew(he)) return null
  const word = he.trim()
  const demo = (await db.teacherProfile.findMany({ where: { isDemo: true }, select: { userId: true } })).map((t) => t.userId)
  const card = await db.flashcard.findFirst({
    where: {
      isActive: true,
      OR: [{ wordHe: { in: [word, plainHe(word)] } }, { wordHeVowels: word }],
      lesson: { deletedAt: null, status: "PUBLISHED", OR: [{ authorId: null }, { authorId: { notIn: demo } }] },
    },
    orderBy: { createdAt: "asc" },
    select: { translationRu: true },
  })
  return card?.translationRu.slice(0, OWN_RU_MAX) ?? null
}
