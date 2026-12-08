"use server"

import { revalidatePath } from "next/cache"
import { after } from "next/server"
import { z } from "zod"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { replaceInJson } from "@/lib/proofread"
import { createCourseFromPlan, planCourse } from "@/server/services/lesson-builder"
import { kickCourseGeneration } from "@/server/services/course-gen"
import { proofreadLessonById, transformLesson } from "@/server/services/lesson-fix"
import { demoBlocked } from "@/server/services/demo"
import { spendAi } from "@/server/services/ai-quota"

async function requireTeacher() {
  const session = await auth()
  return session?.user?.role === "TEACHER" ? session.user : null
}

const LEVELS = ["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE"] as const

/** A draft syllabus for the teacher to edit before any lesson is written */
export async function planCourseAction(level: string, count: number, focus: string) {
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }
  if (!LEVELS.includes(level as never)) return { success: false as const, error: "Выберите уровень" }
  if (!process.env.ANTHROPIC_API_KEY) return { success: false as const, error: "ИИ не настроен" }
  try {
    return { success: true as const, data: await planCourse(level, Math.max(4, Math.min(30, Math.round(count) || 20)), focus.trim().slice(0, 500)) }
  } catch (err) {
    return { success: false as const, error: err instanceof Error ? err.message : "Не удалось составить план" }
  }
}

const planSchema = z.object({
  title: z.string().trim().min(1, "Введите название курса").max(120),
  description: z.string().trim().max(600),
  lessons: z.array(z.object({ title: z.string().trim().min(1), topic: z.string().trim().max(600) })).min(1, "Добавьте уроки").max(30),
})

/** Creates the course with its lessons and starts writing them in the background */
export async function createCourseAction(level: string, plan: z.input<typeof planSchema>) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  const user = await requireTeacher()
  if (!user) return { success: false as const, error: "Нет доступа" }
  if (!LEVELS.includes(level as never)) return { success: false as const, error: "Выберите уровень" }
  const parsed = planSchema.safeParse(plan)
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте план" }
  { const over = await spendAi(parsed.data.lessons.length); if (over) return { success: false as const, error: over } }
  const course = await createCourseFromPlan(user.id, level, parsed.data)
  after(() => kickCourseGeneration(course.id))
  revalidatePath("/teacher/course-list")
  return { success: true as const, data: { id: course.id } }
}

/** Restart the chain if it stopped (for example after a deploy) */
export async function resumeCourseGeneration(courseId: string) {
  // Courses are shared with real students: the test cabinet cannot write them
  { const blocked = await demoBlocked(); if (blocked) return { success: false, error: blocked } }
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  const course = await db.course.findFirst({ where: { id: courseId, deletedAt: null }, select: { id: true } })
  if (!course) return { success: false, error: "Курс не найден" }
  { const over = await spendAi(); if (over) return { success: false, error: over } }
  after(() => kickCourseGeneration(course.id))
  return { success: true }
}

/* ---------- Proofreading a lesson ---------- */

async function ownLesson(lessonId: string) {
  const user = await requireTeacher()
  if (!user) return null
  return db.lesson.findFirst({
    where: { id: lessonId, authorId: user.id, deletedAt: null },
    include: { exercises: { where: { isActive: true } }, flashcards: { where: { isActive: true } } },
  })
}

/** Mends mixed-alphabet letters, then the AI lists the remaining clear Hebrew mistakes for the teacher to accept */
export async function proofreadLesson(lessonId: string) {
  const l = await ownLesson(lessonId)
  if (!l) return { success: false as const, error: "Урок не найден" }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }
  if (!process.env.ANTHROPIC_API_KEY) return { success: false as const, error: "ИИ не настроен" }
  try {
    const data = await proofreadLessonById(l.id)
    if (data.mended) revalidatePath(`/teacher/lessons/${lessonId}`)
    return { success: true as const, data }
  } catch (err) {
    return { success: false as const, error: err instanceof Error ? err.message : "Не удалось проверить" }
  }
}

/** Replace one fragment everywhere in the lesson: text, exercises and flashcards */
export async function applyLessonFix(lessonId: string, wrong: string, right: string) {
  const l = await ownLesson(lessonId)
  if (!l) return { success: false, error: "Урок не найден", count: 0 }
  if (!wrong || wrong === right) return { success: false, error: "Нечего исправлять", count: 0 }
  const count = await transformLesson(l.id, (v) => replaceInJson(v, wrong, right).value)
  revalidatePath(`/teacher/lessons/${lessonId}`)
  return { success: true, count }
}
