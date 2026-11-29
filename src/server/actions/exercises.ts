"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import type { ExerciseType, ExerciseContent, ExerciseCorrectAnswer } from "@/types/exercise"

const createExerciseSchema = z.object({
  lessonId: z.string().optional(),
  type: z.string(),
  level: z.enum(["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE", "YAEL"]),
  titleRu: z.string().optional(),
  instructions: z.string().optional(),
  content: z.any(),
  correctAnswer: z.any(),
  hints: z.array(z.string()).optional(),
  explanation: z.string().optional(),
  durationSeconds: z.number().int().optional(),
  sortOrder: z.number().int().default(0),
})

export type CreateExerciseInput = z.infer<typeof createExerciseSchema>

export async function createExercise(input: CreateExerciseInput) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" }
  }

  const parsed = createExerciseSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Ошибка" }
  }

  const data = parsed.data
  const exercise = await db.exercise.create({
    data: {
      lessonId: data.lessonId,
      type: data.type as never,
      level: data.level as never,
      titleRu: data.titleRu,
      instructions: data.instructions,
      content: data.content,
      correctAnswer: data.correctAnswer,
      hints: data.hints ?? [],
      explanation: data.explanation,
      durationSeconds: data.durationSeconds,
      sortOrder: data.sortOrder,
    },
  })

  if (data.lessonId) revalidatePath(`/teacher/lessons/${data.lessonId}`)
  return { success: true, data: { exerciseId: exercise.id } }
}

export async function updateExercise(exerciseId: string, input: Partial<CreateExerciseInput>) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" }
  }

  await db.exercise.update({
    where: { id: exerciseId },
    data: {
      ...(input.titleRu !== undefined && { titleRu: input.titleRu }),
      ...(input.instructions !== undefined && { instructions: input.instructions }),
      ...(input.content !== undefined && { content: input.content }),
      ...(input.correctAnswer !== undefined && { correctAnswer: input.correctAnswer }),
      ...(input.hints !== undefined && { hints: input.hints }),
      ...(input.explanation !== undefined && { explanation: input.explanation }),
      ...(input.durationSeconds !== undefined && { durationSeconds: input.durationSeconds }),
      ...(input.sortOrder !== undefined && { sortOrder: input.sortOrder }),
    },
  })

  return { success: true }
}

export async function deleteExercise(exerciseId: string) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" }
  }

  const exercise = await db.exercise.findUnique({ where: { id: exerciseId } })
  await db.exercise.delete({ where: { id: exerciseId } })
  if (exercise?.lessonId) revalidatePath(`/teacher/lessons/${exercise.lessonId}`)
  return { success: true }
}

export async function getLessonExercises(lessonId: string) {
  const session = await auth()
  if (!session?.user) return []

  return db.exercise.findMany({
    where: { lessonId, isActive: true },
    orderBy: { sortOrder: "asc" },
  })
}

export async function submitExerciseAttempt(input: {
  exerciseId: string
  answer: unknown
  timeTaken?: number
  isPreview?: boolean
  lessonAttemptId?: string
}) {
  const session = await auth()
  if (!session?.user || session.user.role !== "STUDENT") {
    return { success: false, error: "Нет доступа" }
  }

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
  })
  if (!student) return { success: false, error: "Профиль не найден" }

  const exercise = await db.exercise.findUnique({
    where: { id: input.exerciseId },
  })
  if (!exercise) return { success: false, error: "Упражнение не найдено" }

  const { isCorrect, score } = checkAnswer(
    exercise.type as ExerciseType,
    exercise.content as unknown as ExerciseContent,
    exercise.correctAnswer as unknown as ExerciseCorrectAnswer,
    input.answer
  )

  if (!input.isPreview) {
    await db.exerciseAttempt.create({
      data: {
        exerciseId: input.exerciseId,
        studentId: student.id,
        lessonAttemptId: input.lessonAttemptId,
        answer: input.answer as never,
        isCorrect,
        score,
        timeTaken: input.timeTaken,
        isPreview: false,
      },
    })
  }

  return {
    success: true,
    data: {
      isCorrect,
      score,
      explanation: exercise.explanation,
      correctAnswer: exercise.correctAnswer,
    },
  }
}

function checkAnswer(
  type: ExerciseType,
  content: ExerciseContent,
  correctAnswer: ExerciseCorrectAnswer,
  userAnswer: unknown
): { isCorrect: boolean; score: number } {
  try {
    switch (type) {
      case "SINGLE_CHOICE": {
        const ca = correctAnswer as { answer: string }
        const ua = userAnswer as { answer: string }
        const correct = ua?.answer?.trim() === ca.answer?.trim()
        return { isCorrect: correct, score: correct ? 100 : 0 }
      }

      case "MULTIPLE_CHOICE": {
        const ca = correctAnswer as { answers: string[] }
        const ua = userAnswer as { answers: string[] }
        const correct = new Set(ca.answers)
        const given = new Set(ua?.answers ?? [])
        const hits = [...correct].filter((x) => given.has(x)).length
        const score = Math.round((hits / correct.size) * 100)
        return { isCorrect: hits === correct.size && given.size === correct.size, score }
      }

      case "FILL_BLANK": {
        const ca = correctAnswer as { answers: string[] }
        const ua = userAnswer as { answers: string[] }
        const given = ua?.answers ?? []
        let hits = 0
        ca.answers.forEach((ans, i) => {
          if ((given[i] ?? "").trim().toLowerCase() === ans.trim().toLowerCase()) hits++
        })
        const score = Math.round((hits / ca.answers.length) * 100)
        return { isCorrect: hits === ca.answers.length, score }
      }

      case "MATCHING": {
        const ca = correctAnswer as { pairs: Array<{ left: string; right: string }> }
        const ua = userAnswer as { pairs: Array<{ left: string; right: string }> }
        const givenMap = new Map((ua?.pairs ?? []).map((p) => [p.left, p.right]))
        let hits = 0
        ca.pairs.forEach((p) => {
          if (givenMap.get(p.left) === p.right) hits++
        })
        const score = Math.round((hits / ca.pairs.length) * 100)
        return { isCorrect: hits === ca.pairs.length, score }
      }

      case "DRAG_ORDER":
      case "SENTENCE_BUILD": {
        const ca = correctAnswer as { sentence?: string; order?: string[]; alternatives?: string[] }
        const ua = userAnswer as { sentence?: string; order?: string[] }
        const userStr = (ua?.sentence ?? ua?.order?.join(" ") ?? "").trim().toLowerCase()
        const correctStr = (ca?.sentence ?? ca?.order?.join(" ") ?? "").trim().toLowerCase()
        const alts = (ca.alternatives ?? []).map((a) => a.trim().toLowerCase())
        const correct = userStr === correctStr || alts.includes(userStr)
        return { isCorrect: correct, score: correct ? 100 : 0 }
      }

      case "TRANSLATE":
      case "ERROR_CORRECTION":
      case "VERB_FORM":
      case "LETTER_EXERCISE":
      case "VOWEL_EXERCISE": {
        const ca = correctAnswer as { answer?: string; form?: string; correction?: string; alternatives?: string[] }
        const ua = userAnswer as { answer?: string; form?: string; correction?: string }
        const correctStr = (ca.answer ?? ca.form ?? ca.correction ?? "").trim().toLowerCase()
        const userStr = (ua?.answer ?? ua?.form ?? ua?.correction ?? "").trim().toLowerCase()
        const alts = (ca.alternatives ?? []).map((a) => a.trim().toLowerCase())
        const correct = userStr === correctStr || alts.includes(userStr)
        return { isCorrect: correct, score: correct ? 100 : 0 }
      }

      case "DIALOGUE": {
        const ca = correctAnswer as { answers: string[] }
        const ua = userAnswer as { answers: string[] }
        const given = ua?.answers ?? []
        let hits = 0
        ca.answers.forEach((ans, i) => {
          if ((given[i] ?? "").trim().toLowerCase() === ans.trim().toLowerCase()) hits++
        })
        const score = Math.round((hits / ca.answers.length) * 100)
        return { isCorrect: hits === ca.answers.length, score }
      }

      case "WRITTEN":
        // Teacher reviews manually — always pass with 50% score
        return { isCorrect: true, score: 50 }

      case "LISTENING": {
        const ca = correctAnswer as { answer: string }
        const ua = userAnswer as { answer: string }
        const correct = (ua?.answer ?? "").trim().toLowerCase() === ca.answer.trim().toLowerCase()
        return { isCorrect: correct, score: correct ? 100 : 0 }
      }

      default:
        return { isCorrect: false, score: 0 }
    }
  } catch {
    return { isCorrect: false, score: 0 }
  }
}
