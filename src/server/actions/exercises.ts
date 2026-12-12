"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import type { ExerciseType, ExerciseContent, ExerciseCorrectAnswer } from "@/types/exercise"
import { checkAnswer } from "@/lib/exercise-check"
import { demoBlocked } from "@/server/services/demo"
import { studentHasLesson } from "@/server/services/student-access"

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
  sortOrder: z.number().int().optional(),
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
  // A new exercise goes to the end of the lesson (without a number it got 0 and jumped before all the others)
  const last = data.sortOrder === undefined && data.lessonId
    ? await db.exercise.findFirst({ where: { lessonId: data.lessonId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } })
    : null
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
      sortOrder: data.sortOrder ?? (last ? last.sortOrder + 1 : undefined),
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
  if (current.lessonId) revalidatePath(`/teacher/lessons/${current.lessonId}`)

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
  // An exercise students have already answered is only hidden: their answers and results stay
  // (deleting it used to fail on the saved answers, with no message to the teacher)
  const answered = await db.exerciseAttempt.count({ where: { exerciseId } })
  if (answered) await db.exercise.update({ where: { id: exerciseId }, data: { isActive: false } })
  else await db.exercise.delete({ where: { id: exerciseId } })
  if (exercise?.practiceSection) revalidatePath("/teacher/practice")
  if (exercise?.lessonId) revalidatePath(`/teacher/lessons/${exercise.lessonId}`)
  return { success: true }
}

/** All exercises of a lesson with their answers: only for the teacher who wrote the lesson */
export async function getLessonExercises(lessonId: string) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") return []

  return db.exercise.findMany({
    where: { lessonId, isActive: true, lesson: { authorId: session.user.id } },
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

  if (typeof input.exerciseId !== "string") return { success: false, error: "Упражнение не найдено" }
  const exercise = await db.exercise.findUnique({
    where: { id: input.exerciseId },
  })
  // Only an exercise of a lesson this student studies: assigned to them or in a course they take
  if (!exercise || !exercise.isActive || !exercise.lessonId || !(await studentHasLesson(student.id, exercise.lessonId))) {
    return { success: false, error: "Упражнение не найдено" }
  }

  // The answer joins the lesson attempt only when the attempt is this student's own, of this very lesson
  let lessonAttemptId: string | null = null
  if (input.lessonAttemptId) {
    const own = await db.lessonAttempt.findFirst({
      where: { id: input.lessonAttemptId, completedAt: null, assignment: { studentId: student.id, lessonId: exercise.lessonId } },
      select: { id: true },
    })
    // A finished or someone else's attempt: the answer is still saved, just not counted in a lesson result
    lessonAttemptId = own?.id ?? null
  }
  // An answer sent without the attempt still joins the student's open attempt of this lesson, if there is one:
  // otherwise the right answer could be learnt outside the lesson and then given in it (audit B-02)
  if (!lessonAttemptId && !input.isPreview) {
    const open = await db.lessonAttempt.findFirst({
      where: { completedAt: null, isPreview: false, assignment: { studentId: student.id, lessonId: exercise.lessonId } },
      orderBy: { startedAt: "desc" },
      select: { id: true },
    })
    lessonAttemptId = open?.id ?? null
  }
  const timeTaken = Number.isInteger(input.timeTaken) && input.timeTaken! >= 0 && input.timeTaken! < 86_400 ? input.timeTaken : undefined

  // In a lesson the first answer to an exercise is final: answering again only shows that result
  // again, so the right answer learnt from the first reply cannot turn the lesson into 100 % (audit B-02)
  if (lessonAttemptId && !input.isPreview) {
    const first = await db.exerciseAttempt.findFirst({
      where: { lessonAttemptId, exerciseId: exercise.id, isPreview: false },
      orderBy: { createdAt: "asc" },
      select: { isCorrect: true, score: true, answer: true },
    })
    if (first) {
      return {
        success: true,
        data: {
          isCorrect: first.isCorrect,
          score: first.score ?? 0,
          pending: exercise.type === "WRITTEN" && !first.isCorrect,
          explanation: exercise.explanation,
          correctAnswer: exercise.correctAnswer,
          answer: first.answer,
          repeated: true,
        },
      }
    }
  }

  const { isCorrect, score, pending } = checkAnswer(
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
        lessonAttemptId,
        answer: input.answer as never,
        isCorrect,
        score,
        timeTaken,
        isPreview: false,
      },
    })
  }

  // The right answer and the explanation come only with an answer that counts in a lesson:
  // a preview or an answer outside a lesson attempt would show them without any result (audit B-02/B-03)
  const counted = !!lessonAttemptId && !input.isPreview
  return {
    success: true,
    data: {
      isCorrect,
      score,
      pending: !!pending,
      explanation: counted ? exercise.explanation : null,
      correctAnswer: counted ? exercise.correctAnswer : undefined,
    },
  }
}

