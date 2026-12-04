"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import type { ExerciseType, ExerciseContent, ExerciseCorrectAnswer } from "@/types/exercise"
import { checkAnswer } from "@/lib/exercise-check"
import { demoBlocked } from "@/server/services/demo"

/** May this teacher change an exercise of this lesson (or, without a lesson, a shared practice task)? */
async function canEditExercise(userId: string, lessonId: string | null | undefined): Promise<string | null> {
  if (lessonId) {
    const own = await db.lesson.count({ where: { id: lessonId, authorId: userId } })
    return own ? null : "Урок не найден"
  }
  return demoBlocked()
}

const createExerciseSchema = z.object({
  lessonId: z.string().optional(),
  type: z.string(),
  level: z.enum(["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE"]),
  titleRu: z.string().optional(),
  instructions: z.string().optional(),
  content: z.any(),
  correctAnswer: z.any(),
  hints: z.array(z.string()).optional(),
  explanation: z.string().optional(),
  durationSeconds: z.number().int().optional(),
  sortOrder: z.number().int().default(0),
  practiceSection: z.enum(["words", "reading", "speaking", "grammar", "test"]).optional(),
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
  const denied = await canEditExercise(session.user.id, data.lessonId)
  if (denied) return { success: false, error: denied }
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
      practiceSection: data.practiceSection,
    },
  })

  if (data.practiceSection) revalidatePath("/teacher/practice")
  if (data.lessonId) revalidatePath(`/teacher/lessons/${data.lessonId}`)
  return { success: true, data: { exerciseId: exercise.id } }
}

export async function updateExercise(exerciseId: string, input: Partial<CreateExerciseInput>) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" }
  }

  const current = await db.exercise.findUnique({ where: { id: exerciseId }, select: { lessonId: true } })
  if (!current) return { success: false, error: "Упражнение не найдено" }
  const denied = await canEditExercise(session.user.id, current.lessonId)
  if (denied) return { success: false, error: denied }
  await db.exercise.update({
    where: { id: exerciseId },
    data: {
      ...(input.level !== undefined && { level: input.level }),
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
  if (!exercise) return { success: false, error: "Упражнение не найдено" }
  const denied = await canEditExercise(session.user.id, exercise.lessonId)
  if (denied) return { success: false, error: denied }
  await db.exercise.delete({ where: { id: exerciseId } })
  if (exercise?.practiceSection) revalidatePath("/teacher/practice")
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

