"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { normalizeKidsWords } from "@/lib/kids"
import { lessonLetters } from "@/lib/kids-letters"
import { generateKidsLesson, generateKidsPhrases } from "@/server/services/kids"
import { currentTeacherId, demoBlocked } from "@/server/services/demo"
import { spendAi } from "@/server/services/ai-quota"

async function requireTeacher() {
  const session = await auth()
  return session?.user?.role === "TEACHER" ? session.user : null
}

function refresh(id?: string) {
  revalidatePath("/teacher/kids")
  revalidatePath("/student/kids")
  revalidatePath("/student/missions")
  if (id) revalidatePath(`/student/kids/${id}`)
}

/** The child's best result for a lesson; a replay never lowers the stars */
export async function saveKidsProgress(kidsLessonId: string, stars: number) {
  const session = await auth()
  if (session?.user?.role !== "STUDENT") return { success: false }
  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id }, select: { id: true } })
  if (!student) return { success: false }
  const s = Math.max(1, Math.min(3, Math.round(stars)))
  const prev = await db.kidsProgress.findUnique({ where: { studentId_kidsLessonId: { studentId: student.id, kidsLessonId } } })
  await db.kidsProgress.upsert({
    where: { studentId_kidsLessonId: { studentId: student.id, kidsLessonId } },
    create: { studentId: student.id, kidsLessonId, stars: s, playedCount: 1 },
    update: { stars: Math.max(prev?.stars ?? 0, s), playedCount: { increment: 1 } },
  })
  revalidatePath("/student/kids")
  revalidatePath("/student/missions")
  return { success: true }
}

export async function setStudentKidMode(studentId: string, isKid: boolean) {
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  const teacherId = await currentTeacherId()
  const res = await db.studentProfile.updateMany({ where: { id: studentId, teacherId: teacherId ?? "-" }, data: { isKid } })
  if (!res.count) return { success: false, error: "Ученик не найден" }
  revalidatePath(`/teacher/students/${studentId}`)
  return { success: true }
}

/** 6–8 non-readers: pictures and sound; 6–8 readers: syllables, words and phrases; 9–12: story missions */
export async function setStudentKidAge(studentId: string, kidAge: "young" | "older" | "teen") {
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  if (!["young", "older", "teen"].includes(kidAge)) return { success: false, error: "Неизвестный возраст" }
  const teacherId = await currentTeacherId()
  const res = await db.studentProfile.updateMany({ where: { id: studentId, teacherId: teacherId ?? "-" }, data: { kidAge } })
  if (!res.count) return { success: false, error: "Ученик не найден" }
  revalidatePath(`/teacher/students/${studentId}`)
  return { success: true }
}

export async function generateKidsPhrasesDraft(words: Array<{ he: string; translit: string; ru: string; emoji: string }>) {
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }
  const list = normalizeKidsWords(words)
  if (list.length < 3) return { success: false as const, error: "Сначала добавьте хотя бы 3 слова" }
  if (!process.env.ANTHROPIC_API_KEY) return { success: false as const, error: "ИИ не настроен" }
  try {
    return { success: true as const, data: await generateKidsPhrases(list) }
  } catch (err) {
    console.error("[kids] phrases", err)
    return { success: false as const, error: err instanceof Error ? err.message : "Не удалось придумать фразы" }
  }
}

export async function generateKidsDraft(topic: string) {
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }
  if (!topic.trim()) return { success: false as const, error: "Напишите тему" }
  if (!process.env.ANTHROPIC_API_KEY) return { success: false as const, error: "ИИ не настроен" }
  try {
    return { success: true as const, data: await generateKidsLesson(topic.trim().slice(0, 120)) }
  } catch (err) {
    console.error("[kids] generate", err)
    return { success: false as const, error: err instanceof Error ? err.message : "Не удалось подобрать слова" }
  }
}

/** The whole word lesson from one topic: title, picture, 10 words and phrases for readers; nothing is saved */
export async function generateKidsFullDraft(topic: string) {
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }
  if (!topic.trim()) return { success: false as const, error: "Напишите тему" }
  if (!process.env.ANTHROPIC_API_KEY) return { success: false as const, error: "ИИ не настроен" }
  try {
    const lesson = await generateKidsLesson(topic.trim().slice(0, 120))
    // Phrases are a bonus for children who read: the lesson is still usable without them
    const phrases = await generateKidsPhrases(lesson.words).catch((err) => { console.error("[kids] full phrases", err); return [] })
    return { success: true as const, data: { ...lesson, phrases } }
  } catch (err) {
    console.error("[kids] full", err)
    return { success: false as const, error: err instanceof Error ? err.message : "Не удалось сделать урок" }
  }
}

/** A hidden copy of a lesson at the end of the list, to change into a new lesson */
export async function duplicateKidsLesson(id: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  const src = await db.kidsLesson.findUnique({ where: { id } })
  if (!src) return { success: false as const, error: "Урок не найден" }
  const last = await db.kidsLesson.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } })
  const row = await db.kidsLesson.create({
    data: {
      title: `${src.title} (копия)`.slice(0, 120), emoji: src.emoji, topic: src.topic, kind: src.kind, letters: src.letters,
      words: src.words as never, phrases: src.phrases as never, ...(src.play ? { play: src.play as never } : {}), sortOrder: (last?.sortOrder ?? 0) + 10, isActive: false,
    },
  })
  refresh(row.id)
  return { success: true as const, data: { id: row.id } }
}

const saveSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "Введите название").max(120),
  emoji: z.string().trim().min(1, "Выберите эмодзи урока").max(16),
  topic: z.string().trim().max(120).optional(),
  sortOrder: z.number().int().min(0).max(10000),
  kind: z.enum(["words", "letters"]).default("words"),
  words: z.array(z.object({ he: z.string(), translit: z.string(), ru: z.string(), emoji: z.string() })),
  phrases: z.array(z.object({ he: z.string(), translit: z.string(), ru: z.string(), emoji: z.string() })).default([]),
  letters: z.array(z.string()).default([]),
  isActive: z.boolean(),
})

export async function saveKidsLesson(input: z.input<typeof saveSchema>) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  const parsed = saveSchema.safeParse(input)
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте поля" }
  const d = parsed.data
  const words = d.kind === "letters" ? [] : normalizeKidsWords(d.words)
  const letters = d.kind === "letters" ? lessonLetters(d.letters).map((l) => l.letter) : []
  if (d.kind === "letters" && letters.length < 2) return { success: false as const, error: "Выберите хотя бы 2 буквы" }
  if (d.kind === "words" && words.length < 3) return { success: false as const, error: "Нужно хотя бы 3 слова с картинкой, словом на иврите и переводом" }
  const data = { kind: d.kind, letters, title: d.title, emoji: d.emoji, topic: d.topic || null, sortOrder: d.sortOrder, isActive: d.isActive, words: words as never,
    phrases: (d.kind === "letters" ? [] : normalizeKidsWords(d.phrases).filter((p) => p.he.split(/\s+/).length >= 2)) as never }
  const row = d.id ? await db.kidsLesson.update({ where: { id: d.id }, data }) : await db.kidsLesson.create({ data })
  refresh(row.id)
  return { success: true as const, data: { id: row.id } }
}

export async function setKidsLessonActive(id: string, isActive: boolean) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  await db.kidsLesson.update({ where: { id }, data: { isActive } })
  refresh(id)
  return { success: true }
}

export async function deleteKidsLesson(id: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  await db.kidsLesson.delete({ where: { id } })
  refresh(id)
  return { success: true }
}
