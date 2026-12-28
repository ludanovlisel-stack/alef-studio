"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { normalizeMission } from "@/lib/missions"
import { generateMission } from "@/server/services/missions"
import { demoBlocked } from "@/server/services/demo"
import { spendAi } from "@/server/services/ai-quota"

async function requireTeacher() {
  const session = await auth()
  return session?.user?.role === "TEACHER" ? session.user : null
}

function refresh(id?: string) {
  revalidatePath("/teacher/kids")
  revalidatePath("/student/missions")
  if (id) revalidatePath(`/student/missions/${id}`)
}

/** Best points and best challenge record of a finished mission; replays never lower them */
export async function saveMissionProgress(missionId: string, xp: number, record: number) {
  const session = await auth()
  if (session?.user?.role !== "STUDENT") return { success: false }
  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id }, select: { id: true } })
  if (!student) return { success: false }
  const safeXp = Math.max(0, Math.min(2000, Math.round(xp)))
  const safeRecord = Math.max(0, Math.min(200, Math.round(record)))
  const key = { studentId_missionId: { studentId: student.id, missionId } }
  const prev = await db.missionProgress.findUnique({ where: key })
  await db.missionProgress.upsert({
    where: key,
    create: { studentId: student.id, missionId, bestXp: safeXp, bestRecord: safeRecord, playedCount: 1 },
    update: { bestXp: Math.max(prev?.bestXp ?? 0, safeXp), bestRecord: Math.max(prev?.bestRecord ?? 0, safeRecord), playedCount: { increment: 1 } },
  })
  revalidatePath("/student/missions")
  return { success: true, newRecord: safeRecord > (prev?.bestRecord ?? 0) }
}

export async function generateMissionDraft(place: string, topic: string, rule: string) {
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }
  if (!place.trim() || !topic.trim()) return { success: false as const, error: "Напишите место и тему" }
  if (!process.env.ANTHROPIC_API_KEY) return { success: false as const, error: "ИИ не настроен" }
  try {
    return { success: true as const, data: await generateMission({ place: place.trim().slice(0, 80), topic: topic.trim().slice(0, 300), rule: rule.trim().slice(0, 200) || "одно простое правило по теме" }) }
  } catch (err) {
    console.error("[missions] generate", err)
    return { success: false as const, error: err instanceof Error ? err.message : "Не удалось создать миссию" }
  }
}

/** A hidden copy of a mission at the end of the list, to change into a new mission */
export async function duplicateMission(id: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  const src = await db.kidsMission.findUnique({ where: { id } })
  if (!src) return { success: false as const, error: "Миссия не найдена" }
  const last = await db.kidsMission.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } })
  const row = await db.kidsMission.create({
    data: {
      title: `${src.title} (копия)`.slice(0, 120), place: src.place, emoji: src.emoji, topic: src.topic,
      content: src.content as never, sortOrder: (last?.sortOrder ?? 0) + 10, isActive: false,
    },
  })
  refresh(row.id)
  return { success: true as const, data: { id: row.id } }
}

const saveSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "Введите название").max(120),
  place: z.string().trim().max(80).optional(),
  emoji: z.string().trim().min(1, "Выберите эмодзи").max(16),
  topic: z.string().trim().max(300).optional(),
  sortOrder: z.number().int().min(0).max(10000),
  isActive: z.boolean(),
  content: z.unknown(),
})

export async function saveMission(input: z.input<typeof saveSchema>) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  const parsed = saveSchema.safeParse(input)
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте поля" }
  const d = parsed.data
  // a mission that has a game keeps it, whatever form it is saved from
  const kept = d.id ? (await db.kidsMission.findUnique({ where: { id: d.id }, select: { content: true } }))?.content as { play?: unknown } | null | undefined : null
  const content = { ...normalizeMission(d.content), ...(kept?.play ? { play: kept.play } : {}) }
  if (content.words.length < 3) return { success: false as const, error: "Нужно хотя бы 3 слова миссии" }
  const data = {
    title: d.title, place: d.place || null, emoji: d.emoji, topic: d.topic || null, sortOrder: d.sortOrder, isActive: d.isActive,
    content: content as never,
  }
  const row = d.id ? await db.kidsMission.update({ where: { id: d.id }, data }) : await db.kidsMission.create({ data })
  refresh(row.id)
  return { success: true as const, data: { id: row.id } }
}

export async function setMissionActive(id: string, isActive: boolean) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  await db.kidsMission.update({ where: { id }, data: { isActive } })
  refresh(id)
  return { success: true }
}

export async function deleteMission(id: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  await db.kidsMission.delete({ where: { id } })
  refresh(id)
  return { success: true }
}
