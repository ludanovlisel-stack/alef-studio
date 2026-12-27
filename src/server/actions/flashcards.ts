"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { studentLessonAccess } from "@/server/services/lesson-access"
import { studentCards } from "@/server/services/own-words"
import { OWN_TAG } from "@/lib/own-words"
import { revalidatePath } from "next/cache"

export async function updateFlashcard(
  id: string,
  data: {
    wordHe: string
    wordHeVowels?: string
    translationRu: string
    partOfSpeech?: string
    exampleHe?: string
    exampleRu?: string
  }
) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") return { success: false, error: "Unauthorized" }

  const card = await db.flashcard.findFirst({
    where: { id, lesson: { authorId: session.user.id } },
  })
  if (!card) return { success: false, error: "Not found" }

  await db.flashcard.update({
    where: { id },
    data: {
      wordHe: data.wordHe.trim(),
      wordHeVowels: data.wordHeVowels?.trim() || null,
      translationRu: data.translationRu.trim(),
      partOfSpeech: data.partOfSpeech?.trim() || null,
      exampleHe: data.exampleHe?.trim() || null,
      exampleRu: data.exampleRu?.trim() || null,
    },
  })

  revalidatePath(`/teacher/lessons/${card.lessonId}`)
  return { success: true }
}

export async function deleteFlashcard(id: string) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") return { success: false, error: "Unauthorized" }

  const card = await db.flashcard.findFirst({
    where: { id, lesson: { authorId: session.user.id } },
  })
  if (!card) return { success: false, error: "Not found" }

  await db.flashcard.update({ where: { id }, data: { isActive: false } })

  revalidatePath(`/teacher/lessons/${card.lessonId}`)
  return { success: true }
}

// SM-2 spaced repetition algorithm
function sm2(easeFactor: number, interval: number, repetitions: number, quality: number) {
  // quality: 0=wrong, 1=hard, 2=good, 3=easy
  let newEF = easeFactor + (0.1 - (3 - quality) * (0.08 + (3 - quality) * 0.02))
  if (newEF < 1.3) newEF = 1.3

  let newInterval: number
  let newReps: number

  if (quality < 1) {
    newReps = 0
    newInterval = 1
  } else {
    newReps = repetitions + 1
    if (repetitions === 0) newInterval = 1
    else if (repetitions === 1) newInterval = 6
    else newInterval = Math.round(interval * newEF)
  }

  const dueDate = new Date()
  dueDate.setDate(dueDate.getDate() + newInterval)

  return { easeFactor: newEF, interval: newInterval, repetitions: newReps, dueDate }
}

export async function reviewFlashcard(flashcardId: string, rawQuality: number) {
  const session = await auth()
  if (!session?.user) return { success: false, error: "Unauthorized" }
  // The page sends 0 = wrong … 3 = easy; anything else is refused, so the schedule cannot be pushed off by hand
  const quality = Number(rawQuality)
  if (!Number.isInteger(quality) || quality < 0 || quality > 3) return { success: false, error: "Неверная оценка" }
  if (typeof flashcardId !== "string" || !flashcardId) return { success: false, error: "Карточка не найдена" }

  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id } })
  if (!student) return { success: false, error: "No profile" }
  // A word another student saved for themselves is not a card for anyone else
  const card = await db.flashcard.count({
    where: { id: flashcardId, isActive: true, OR: [{ NOT: { tags: { has: OWN_TAG } } }, { progress: { some: { studentId: student.id } } }] },
  })
  if (!card) return { success: false, error: "Карточка не найдена" }

  const existing = await db.flashcardProgress.findUnique({
    where: { studentId_flashcardId: { studentId: student.id, flashcardId } },
  })

  const { easeFactor, interval, repetitions, dueDate } = sm2(
    existing?.easeFactor ?? 2.5,
    existing?.interval ?? 1,
    existing?.repetitions ?? 0,
    quality
  )

  await db.flashcardProgress.upsert({
    where: { studentId_flashcardId: { studentId: student.id, flashcardId } },
    create: { studentId: student.id, flashcardId, easeFactor, interval, repetitions, dueDate, lastReviewedAt: new Date() },
    update: { easeFactor, interval, repetitions, dueDate, lastReviewedAt: new Date() },
  })

  revalidatePath("/student/flashcards")
  return { success: true }
}

export async function getDueFlashcards() {
  const session = await auth()
  if (!session?.user) return { success: false as const, error: "Unauthorized" }

  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id } })
  if (!student) return { success: false as const, error: "No profile" }

  const now = new Date()

  // Only lessons already open to the student (see lesson-access): closed lessons keep their words until then
  const lessonIds = [...(await studentLessonAccess(student.id)).open]

  // Cards due for review (have progress, dueDate <= now)
  const dueProgress = await db.flashcardProgress.findMany({
    where: { studentId: student.id, dueDate: { lte: now }, flashcard: studentCards(student.id, lessonIds) },
    include: { flashcard: true },
  })

  // New cards (no progress yet)
  const reviewedIds = new Set(await db.flashcardProgress.findMany({
    where: { studentId: student.id },
    select: { flashcardId: true },
  }).then((rows) => rows.map((r) => r.flashcardId)))

  const newCards = await db.flashcard.findMany({
    where: {
      lessonId: { in: lessonIds },
      isActive: true,
      id: { notIn: [...reviewedIds] },
    },
    take: 10,
    orderBy: { createdAt: "asc" },
  })

  const dueCards = dueProgress.map((p) => ({ ...p.flashcard, progressId: p.id, interval: p.interval, repetitions: p.repetitions }))
  const newOnes = newCards.map((c) => ({ ...c, progressId: null, interval: 0, repetitions: 0 }))

  return {
    success: true as const,
    dueCards,
    newCards: newOnes,
    total: dueCards.length + newOnes.length,
    dueCount: dueCards.length,
  }
}

export async function getAllFlashcards() {
  const session = await auth()
  if (!session?.user) return { success: false as const, error: "Unauthorized" }

  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id } })
  if (!student) return { success: false as const, error: "No profile" }

  // Only lessons already open to the student (see lesson-access): closed lessons keep their words until then
  const lessonIds = [...(await studentLessonAccess(student.id)).open]

  const flashcards = await db.flashcard.findMany({
    where: studentCards(student.id, lessonIds),
    include: {
      progress: { where: { studentId: student.id }, take: 1 },
    },
    orderBy: { createdAt: "asc" },
  })

  return { success: true as const, flashcards }
}
