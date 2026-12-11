"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { demoBlocked } from "@/server/services/demo"

// ─── Create course ────────────────────────────────────────────────────────────

export async function createCourse(formData: FormData) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }

  const titleRu = (formData.get("titleRu") as string | null)?.trim()
  const titleHe = (formData.get("titleHe") as string | null)?.trim() || null
  const descriptionRu = (formData.get("descriptionRu") as string | null)?.trim() || null
  const level = (formData.get("level") as string | null) ?? "ZERO"

  if (!titleRu) return { success: false as const, error: "Название обязательно" }

  // Generate slug
  const base = titleRu
    .toLowerCase()
    .replace(/[а-яёА-ЯЁ]/g, (c) => CYR_SLUG_MAP[c] ?? c)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "course"

  let slug = base
  let n = 2
  while (await db.course.findUnique({ where: { slug } })) {
    slug = `${base}-${n++}`
  }

  let courseId: string
  try {
    const course = await db.course.create({
      data: { slug, titleRu, titleHe, descriptionRu, level: level as never, isPublished: false },
    })
    courseId = course.id
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Ошибка"
    return { success: false as const, error: msg }
  }
  revalidatePath("/teacher/courses")
  // Outside try: redirect() works by throwing, and catching it showed «NEXT_REDIRECT» as an error
  redirect(`/teacher/courses/${courseId}`)
}

// ─── Update course ────────────────────────────────────────────────────────────

export async function updateCourse(courseId: string, formData: FormData) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }

  const titleRu = (formData.get("titleRu") as string | null)?.trim()
  const titleHe = (formData.get("titleHe") as string | null)?.trim() || null
  const descriptionRu = (formData.get("descriptionRu") as string | null)?.trim() || null
  const level = (formData.get("level") as string | null) ?? "ZERO"

  if (!titleRu) return { success: false as const, error: "Название обязательно" }

  try {
    await db.course.update({
      where: { id: courseId, deletedAt: null },
      data: { titleRu, titleHe, descriptionRu, level: level as never },
    })
    revalidatePath("/teacher/courses")
    revalidatePath(`/teacher/courses/${courseId}`)
    return { success: true as const }
  } catch {
    return { success: false as const, error: "Не удалось сохранить" }
  }
}

// ─── Publish / unpublish ──────────────────────────────────────────────────────

export async function publishCourse(courseId: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }
  try {
    await db.course.update({ where: { id: courseId }, data: { isPublished: true } })
    revalidatePath("/teacher/courses")
    revalidatePath(`/teacher/courses/${courseId}`)
    return { success: true as const }
  } catch {
    return { success: false as const, error: "Ошибка" }
  }
}

export async function unpublishCourse(courseId: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }
  try {
    await db.course.update({ where: { id: courseId }, data: { isPublished: false } })
    revalidatePath("/teacher/courses")
    revalidatePath(`/teacher/courses/${courseId}`)
    return { success: true as const }
  } catch {
    return { success: false as const, error: "Ошибка" }
  }
}

// ─── Delete course (soft) ─────────────────────────────────────────────────────

export async function deleteCourse(courseId: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }
  try {
    await db.course.update({ where: { id: courseId }, data: { deletedAt: new Date() } })
    revalidatePath("/teacher/courses")
    return { success: true as const }
  } catch {
    return { success: false as const, error: "Ошибка" }
  }
}

// ─── Add lesson to course ─────────────────────────────────────────────────────

export async function addLessonToCourse(courseId: string, lessonId: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }

  // Check lesson belongs to this teacher
  const lesson = await db.lesson.findFirst({ where: { id: lessonId, authorId: session.user.id, deletedAt: null } })
  if (!lesson) return { success: false as const, error: "Урок не найден" }

  const maxPos = await db.lessonCoursePosition.findFirst({
    where: { courseId },
    orderBy: { position: "desc" },
    select: { position: true },
  })

  try {
    await db.lessonCoursePosition.create({
      data: { courseId, lessonId, position: (maxPos?.position ?? -1) + 1 },
    })
    revalidatePath(`/teacher/courses/${courseId}`)
    return { success: true as const }
  } catch {
    return { success: false as const, error: "Урок уже добавлен в курс" }
  }
}

// ─── Remove lesson from course ────────────────────────────────────────────────

export async function removeLessonFromCourse(courseId: string, lessonId: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }
  try {
    await db.lessonCoursePosition.deleteMany({ where: { courseId, lessonId } })
    revalidatePath(`/teacher/courses/${courseId}`)
    return { success: true as const }
  } catch {
    return { success: false as const, error: "Ошибка" }
  }
}

// ─── Reorder lessons in course ───────────────────────────────────────────────

export async function reorderCourseLessons(courseId: string, orderedLessonIds: string[]) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }
  try {
    // 20+ lessons on a busy database need more than the default 5 seconds
    await db.$transaction(async (tx) => {
      for (const [idx, lessonId] of orderedLessonIds.entries()) {
        await tx.lessonCoursePosition.updateMany({ where: { courseId, lessonId }, data: { position: idx } })
      }
    }, { maxWait: 20_000, timeout: 60_000 })
    revalidatePath(`/teacher/courses/${courseId}`)
    revalidatePath("/student", "layout")
    return { success: true as const }
  } catch {
    return { success: false as const, error: "Ошибка" }
  }
}

// ─── Cyrillic → latin slug map ─────────────────────────────────────────────────

const CYR_SLUG_MAP: Record<string, string> = {
  а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"yo",ж:"zh",з:"z",и:"i",й:"j",
  к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",
  х:"kh",ц:"ts",ч:"ch",ш:"sh",щ:"sch",ъ:"",ы:"y",ь:"",э:"e",ю:"yu",я:"ya",
}
