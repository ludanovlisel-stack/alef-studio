"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { HEBREW_LEVELS } from "@/lib/utils"
import { normalizeReading } from "@/lib/reading"
import { generateReadingText } from "@/server/services/reading"
import { demoBlocked } from "@/server/services/demo"
import { spendAi } from "@/server/services/ai-quota"

async function requireTeacher() {
  const session = await auth()
  return session?.user?.role === "TEACHER" ? session.user : null
}

const levelSchema = z.enum(HEBREW_LEVELS)

function refresh(id?: string) {
  revalidatePath("/teacher/practice")
  revalidatePath("/student/practice/reading")
  if (id) revalidatePath(`/student/practice/reading/${id}`)
}

/** Draft a passage with the AI for the editor; the teacher reviews it before saving */
export async function generateReadingDraft(level: string, topic: string) {
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }
  const lvl = levelSchema.safeParse(level)
  if (!lvl.success || !topic.trim()) return { success: false as const, error: "Укажите уровень и тему" }
  if (!process.env.ANTHROPIC_API_KEY) return { success: false as const, error: "ИИ не настроен" }
  try {
    return { success: true as const, data: await generateReadingText(lvl.data, topic.trim().slice(0, 200)) }
  } catch (err) {
    console.error("[reading] generate", err)
    return { success: false as const, error: err instanceof Error ? err.message : "Не удалось создать текст" }
  }
}

const saveSchema = z.object({
  id: z.string().optional(),
  level: levelSchema,
  title: z.string().trim().min(1, "Введите название").max(200),
  topic: z.string().trim().max(200).optional(),
  sentences: z.array(z.object({ he: z.string(), translit: z.string(), ru: z.string() })),
  questions: z.array(z.object({ question: z.string(), options: z.array(z.string()), answer: z.string() })),
  isActive: z.boolean(),
  isAiGenerated: z.boolean().optional(),
})

export async function saveReadingText(input: z.input<typeof saveSchema>) {
  // Reading texts are shared with real students: the test cabinet cannot change them
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  const user = await requireTeacher()
  if (!user) return { success: false as const, error: "Нет доступа" }
  const parsed = saveSchema.safeParse(input)
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте поля" }

  const d = parsed.data
  const { sentences, questions } = normalizeReading(d.sentences, d.questions)
  if (!sentences.length) return { success: false as const, error: "Добавьте хотя бы одно предложение на иврите" }
  const data = {
    level: d.level, title: d.title, topic: d.topic || null, isActive: d.isActive,
    sentences: sentences as never, questions: questions as never,
  }

  const row = d.id
    ? await db.readingText.update({ where: { id: d.id }, data })
    : await db.readingText.create({ data: { ...data, authorId: user.id, isAiGenerated: !!d.isAiGenerated } })
  refresh(row.id)
  return { success: true as const, data: { id: row.id, droppedQuestions: d.questions.length - questions.length } }
}

export async function setReadingTextActive(id: string, isActive: boolean) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false, error: blocked } }
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  await db.readingText.update({ where: { id }, data: { isActive } })
  refresh(id)
  return { success: true }
}

export async function deleteReadingText(id: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false, error: blocked } }
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  await db.readingText.delete({ where: { id } })
  refresh(id)
  return { success: true }
}
