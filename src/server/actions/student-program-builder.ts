"use server"

// «Собрать программу под ученика»: the teacher describes what the student needs, the AI picks her ready
// lessons from every course in order (see services/program-builder); she edits the list and assigns it.
// Lessons still to be written go into an unpublished course of their own and are written by ChatGPT in the
// background, like a course from «Создать курс с ИИ»; they take their place in the student's queue once ready.

import { after } from "next/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { demoBlocked } from "@/server/services/demo"
import { spendAi } from "@/server/services/ai-quota"
import { assignProgram, suggestProgram, type ProgramItem } from "@/server/services/program-builder"
import { kickCourseGeneration } from "@/server/services/course-gen"

const LEVELS = ["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE"] as const

async function ownStudent(studentId: string) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return null
  const student = await db.studentProfile.findFirst({
    where: { id: studentId, teacher: { userId: session.user.id } },
    select: { id: true, firstName: true, currentLevel: true },
  })
  return student ? { userId: session.user.id, student } : null
}

export async function suggestStudentProgram(input: { studentId: string; needs: string; level: string; count: number }) {
  const own = await ownStudent(input.studentId)
  if (!own) return { success: false as const, error: "Нет доступа" }
  const needs = input.needs.trim().slice(0, 1500)
  if (needs.length < 3) return { success: false as const, error: "Напишите, что нужно пройти с учеником" }
  if (!LEVELS.includes(input.level as never)) return { success: false as const, error: "Выберите уровень" }
  if (!process.env.ANTHROPIC_API_KEY) return { success: false as const, error: "ИИ не настроен" }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }
  const passed = new Set((await db.lessonAssignment.findMany({
    where: { studentId: own.student.id, status: "COMPLETED" }, select: { lessonId: true },
  })).map((a) => a.lessonId))
  try {
    const items = await suggestProgram({
      authorId: own.userId, level: input.level, needs, passed,
      count: Math.max(3, Math.min(30, Math.round(input.count) || 10)),
    })
    return { success: true as const, data: items }
  } catch (err) {
    return { success: false as const, error: err instanceof Error ? err.message : "Не удалось подобрать уроки" }
  }
}

const applySchema = z.object({
  studentId: z.string().min(1),
  mode: z.enum(["replace", "append"]),
  level: z.enum(LEVELS),
  items: z.array(z.object({
    lessonId: z.string().min(1).optional(),
    title: z.string().trim().min(1).max(120),
    topic: z.string().trim().max(600).default(""),
  })).min(1, "Список пуст").max(40),
})

/** Assign the list to the student in its order; «replace» takes the student off the course they are in */
export async function applyStudentProgram(input: z.input<typeof applySchema>) {
  const parsed = applySchema.safeParse(input)
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте список" }
  const { studentId, mode, level, items } = parsed.data
  const own = await ownStudent(studentId)
  if (!own) return { success: false as const, error: "Нет доступа" }

  const readyIds = items.flatMap((i) => (i.lessonId ? [i.lessonId] : []))
  const mine = new Set((await db.lesson.findMany({
    where: { id: { in: readyIds }, authorId: own.userId, deletedAt: null }, select: { id: true },
  })).map((l) => l.id))
  if (mine.size !== new Set(readyIds).size) return { success: false as const, error: "Какой-то урок не найден — подберите заново" }

  const toWrite = items.filter((i) => !i.lessonId)
  if (toWrite.length) {
    // Writing lessons is what the shared test cabinet must not do, and it costs AI requests
    { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
    { const over = await spendAi(toWrite.length); if (over) return { success: false as const, error: over } }
  }

  const { courseId, assigned, writing } = await assignProgram({ userId: own.userId, studentId, firstName: own.student.firstName, mode, level, items })
  if (courseId) {
    const id = courseId
    after(() => kickCourseGeneration(id))
  }
  revalidatePath(`/teacher/students/${studentId}`)
  revalidatePath("/student", "layout")
  return { success: true as const, data: { assigned, writing } }
}

export type { ProgramItem }
