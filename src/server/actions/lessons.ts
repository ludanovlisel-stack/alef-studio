"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"
import { z } from "zod"

const createLessonSchema = z.object({
  titleRu: z.string().min(1, "Введите название урока"),
  titleHe: z.string().optional(),
  descriptionRu: z.string().optional(),
  level: z.enum(["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE", "YAEL"]).default("ZERO"),
  durationMinutes: z.number().int().min(1).default(45),
  tags: z.array(z.string()).default([]),
})

export type CreateLessonInput = z.infer<typeof createLessonSchema>

export async function createLesson(input: CreateLessonInput) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" }
  }

  const parsed = createLessonSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Ошибка валидации" }
  }

  const data = parsed.data
  const lesson = await db.lesson.create({
    data: {
      titleRu: data.titleRu,
      titleHe: data.titleHe ?? "",
      descriptionRu: data.descriptionRu,
      level: data.level as never,
      durationMinutes: data.durationMinutes,
      tags: data.tags,
      status: "DRAFT",
      authorId: session.user.id,
    },
  })

  revalidatePath("/teacher/lessons")
  return { success: true, data: { lessonId: lesson.id } }
}

const saveLessonSchema = z.object({
  lessonId: z.string(),
  titleRu: z.string().min(1),
  titleHe: z.string().optional(),
  descriptionRu: z.string().optional(),
  level: z.enum(["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE", "YAEL"]),
  durationMinutes: z.number().int().min(1),
  tags: z.array(z.string()),
  content: z.any(),
})

export type SaveLessonInput = z.infer<typeof saveLessonSchema>

export async function saveLesson(input: SaveLessonInput) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" }
  }

  const parsed = saveLessonSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Ошибка" }
  }

  const data = parsed.data

  await db.lesson.update({
    where: { id: data.lessonId },
    data: {
      titleRu: data.titleRu,
      titleHe: data.titleHe ?? "",
      descriptionRu: data.descriptionRu,
      level: data.level as never,
      durationMinutes: data.durationMinutes,
      tags: data.tags,
      content: data.content,
      updatedAt: new Date(),
    },
  })

  revalidatePath(`/teacher/lessons/${data.lessonId}`)
  revalidatePath("/teacher/lessons")
  return { success: true }
}

export async function publishLesson(lessonId: string) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" }
  }

  await db.lesson.update({
    where: { id: lessonId },
    data: { status: "PUBLISHED", publishedAt: new Date() },
  })

  revalidatePath(`/teacher/lessons/${lessonId}`)
  revalidatePath("/teacher/lessons")
  return { success: true }
}

export async function archiveLesson(lessonId: string) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" }
  }

  await db.lesson.update({
    where: { id: lessonId },
    data: { status: "ARCHIVED", archivedAt: new Date() },
  })

  revalidatePath("/teacher/lessons")
  return { success: true }
}

export async function completeLessonAttempt(attemptId: string, correctAnswers: number, totalAnswers: number) {
  const session = await auth()
  if (!session?.user) return { success: false, error: "Нет доступа" }

  await db.lessonAttempt.update({
    where: { id: attemptId },
    data: {
      completedAt: new Date(),
      score: totalAnswers > 0 ? Math.round((correctAnswers / totalAnswers) * 100) : null,
    },
  })

  return { success: true }
}

export async function getLessons() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") return []

  return db.lesson.findMany({
    where: {
      authorId: session.user.id,
      status: { not: "ARCHIVED" },
      deletedAt: null,
    },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      titleRu: true,
      titleHe: true,
      level: true,
      status: true,
      durationMinutes: true,
      tags: true,
      createdAt: true,
      updatedAt: true,
    },
  })
}

export async function mergeLessons(input: {
  lessonIds: string[]
  newTitle: string
  copyExercises: boolean
  copyFlashcards: boolean
}) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }

  const { lessonIds, newTitle, copyExercises, copyFlashcards } = input

  if (lessonIds.length < 2) {
    return { success: false as const, error: "Выберите минимум 2 урока" }
  }

  if (!newTitle.trim()) {
    return { success: false as const, error: "Введите название нового урока" }
  }

  const sourceLessons = await db.lesson.findMany({
    where: { id: { in: lessonIds }, authorId: session.user.id, deletedAt: null },
    include: {
      exercises: copyExercises ? { where: { isActive: true }, orderBy: { sortOrder: "asc" } } : false,
      flashcards: copyFlashcards ? { where: { isActive: true } } : false,
    },
    orderBy: { createdAt: "asc" },
  })

  if (sourceLessons.length < 2) {
    return { success: false as const, error: "Не удалось найти выбранные уроки" }
  }

  // Build combined TipTap content
  const combinedBlocks: unknown[] = []
  for (let i = 0; i < sourceLessons.length; i++) {
    const lesson = sourceLessons[i]
    combinedBlocks.push({
      type: "heading",
      attrs: { level: 2 },
      content: [{ type: "text", text: lesson.titleRu }],
    })
    const lessonContent = lesson.content as { type: string; content?: unknown[] } | null
    if (lessonContent?.content && Array.isArray(lessonContent.content)) {
      combinedBlocks.push(...lessonContent.content)
    }
    if (i < sourceLessons.length - 1) {
      combinedBlocks.push({ type: "horizontalRule" })
    }
  }

  const totalMinutes = sourceLessons.reduce((sum, l) => sum + (l.durationMinutes ?? 0), 0)

  const newLesson = await db.lesson.create({
    data: {
      titleRu: newTitle.trim(),
      titleHe: "",
      level: sourceLessons[0].level,
      status: "DRAFT",
      authorId: session.user.id,
      content: { type: "doc", content: combinedBlocks } as never,
      durationMinutes: totalMinutes || 60,
    },
  })

  if (copyExercises) {
    const exercises = sourceLessons.flatMap((l) => l.exercises ?? [])
    if (exercises.length > 0) {
      await db.exercise.createMany({
        data: exercises.map((ex, i) => ({
          lessonId: newLesson.id,
          type: ex.type,
          level: ex.level,
          titleRu: ex.titleRu,
          instructions: ex.instructions,
          content: ex.content as never,
          correctAnswer: ex.correctAnswer as never,
          hints: ex.hints ?? undefined,
          explanation: ex.explanation,
          durationSeconds: ex.durationSeconds,
          sortOrder: i,
          isActive: true,
        })),
      })
    }
  }

  if (copyFlashcards) {
    const flashcards = sourceLessons.flatMap((l) => l.flashcards ?? [])
    if (flashcards.length > 0) {
      await db.flashcard.createMany({
        data: flashcards.map((fc) => ({
          lessonId: newLesson.id,
          wordHe: fc.wordHe,
          wordHeVowels: fc.wordHeVowels,
          translationRu: fc.translationRu,
          partOfSpeech: fc.partOfSpeech,
          exampleHe: fc.exampleHe,
          exampleRu: fc.exampleRu,
          additionalForms: fc.additionalForms ?? undefined,
          audioUrl: fc.audioUrl,
          level: fc.level,
          tags: fc.tags,
          isActive: true,
        })),
      })
    }
  }

  revalidatePath("/teacher/lessons")
  return { success: true as const, data: { lessonId: newLesson.id } }
}

export async function assignLessonToStudent(studentId: string, lessonId: string) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") return { success: false, error: "Нет доступа" }

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) return { success: false, error: "Профиль не найден" }

  const student = await db.studentProfile.findFirst({ where: { id: studentId, teacherId: teacher.id } })
  if (!student) return { success: false, error: "Ученик не найден" }

  const lesson = await db.lesson.findFirst({ where: { id: lessonId, authorId: session.user.id } })
  if (!lesson) return { success: false, error: "Урок не найден" }

  const existing = await db.lessonAssignment.findFirst({ where: { lessonId, studentId } })
  if (existing) return { success: false, error: "Урок уже назначен" }

  const lastPos = await db.lessonAssignment.findFirst({
    where: { studentId },
    orderBy: { position: "desc" },
    select: { position: true },
  })

  await db.lessonAssignment.create({
    data: { lessonId, studentId, position: (lastPos?.position ?? 0) + 1 },
  })

  revalidatePath(`/teacher/students/${studentId}`)
  return { success: true as const }
}

export async function unassignLessonFromStudent(studentId: string, lessonId: string) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") return { success: false, error: "Нет доступа" }

  await db.lessonAssignment.deleteMany({ where: { lessonId, studentId } })
  revalidatePath(`/teacher/students/${studentId}`)
  return { success: true as const }
}

export async function getStudentLessonAssignments(studentId: string) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") return []

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) return []

  return db.lessonAssignment.findMany({
    where: { studentId, student: { teacherId: teacher.id } },
    include: { lesson: { select: { id: true, titleRu: true, level: true, status: true } } },
    orderBy: { position: "asc" },
  })
}
