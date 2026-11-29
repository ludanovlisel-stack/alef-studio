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
