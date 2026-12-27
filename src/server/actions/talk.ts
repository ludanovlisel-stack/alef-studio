"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { talkOf, talkPlanOf } from "@/lib/talk"
import { demoBlocked } from "@/server/services/demo"
import { spendAi, spendDaily } from "@/server/services/ai-quota"
import { MAX_TTS_CHARS } from "@/server/services/tts"
import { replaceTalkWords, saveTalkAnswer, saveTalkText, talkRequest, voiceTalkBatch, writeTalk } from "@/server/services/talk"

const fail = (error: string) => ({ success: false as const, error })
/** Phrases voiced a day: about four lessons */
const VOICE_PER_DAY = 300
const BATCH = 6

const he = z.string().max(MAX_TTS_CHARS)
const ru = z.string().max(600)
const phrase = z.object({ he, heF: he, ru })
const question = phrase.extend({ hint: ru, answer: he, answerF: he, answerRu: ru })
const talkInput = z.object({
  goal: ru,
  phrases: z.array(phrase).max(20),
  grammar: z.object({ title: ru, text: z.string().max(1500), examples: z.array(phrase).max(12) }),
  questions: z.array(question).max(15),
  scenes: z.array(z.object({ title: ru, place: ru, roleA: ru, roleB: ru, lines: z.array(z.object({ role: z.enum(["a", "b"]), he, ru })).max(24) })).max(5),
  home: z.array(question).max(8),
})

/** The teacher's own conversation lesson, or why not */
async function own(lessonId: string) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return { error: "Нет доступа" }
  const demo = await demoBlocked()
  if (demo) return { error: demo }
  const lesson = await db.lesson.findFirst({ where: { id: String(lessonId), authorId: session.user.id, deletedAt: null }, select: { id: true, metadata: true } })
  if (!lesson || !(talkOf(lesson.metadata) || talkPlanOf(lesson.metadata))) return { error: "Урок не найден" }
  return { id: lesson.id, userId: session.user.id }
}

export async function saveTalk(lessonId: string, input: z.input<typeof talkInput>) {
  const l = await own(lessonId)
  if (!l.id) return fail(l.error!)
  const parsed = talkInput.safeParse(input)
  if (!parsed.success) return fail("Проверьте урок: одна из фраз слишком длинная")
  await saveTalkText(l.id, parsed.data)
  revalidatePath(`/teacher/lessons/${l.id}`)
  return { success: true as const }
}

/** Paid: ChatGPT writes the whole lesson, over the present text if there is one */
export async function writeTalkWithChatGPT(lessonId: string, wish: string) {
  const l = await own(lessonId)
  if (!l.id) return fail(l.error!)
  const over = await spendAi()
  if (over) return fail(over)
  try {
    const req = await talkRequest(l.id, String(wish ?? "").trim().slice(0, 1000))
    const { talk, words } = await writeTalk(req)
    await saveTalkText(l.id, talk)
    await replaceTalkWords(l.id, req.level, words)
    revalidatePath(`/teacher/lessons/${l.id}`)
    return { success: true as const }
  } catch (e) {
    return fail(e instanceof Error ? e.message : "ChatGPT не ответил")
  }
}

/** Paid once per phrase: the next few phrases without a recording. The page calls it until nothing is left */
export async function voiceTalk(lessonId: string) {
  const l = await own(lessonId)
  if (!l.id) return fail(l.error!)
  if (!(await spendDaily("talk-voice", l.userId!, VOICE_PER_DAY, BATCH))) return fail("На сегодня озвучка закончилась, продолжим завтра")
  const { done, left } = await voiceTalkBatch(l.id, BATCH)
  if (!done && left) return fail("Не получилось озвучить. Попробуйте позже")
  if (!left) revalidatePath(`/teacher/lessons/${l.id}`)
  return { success: true as const, left }
}

/** The student's spoken answer as recognised text; only in their own open attempt */
export async function sendTalkAnswer(attemptId: string, questionHe: string, heard: string) {
  const session = await auth()
  if (session?.user?.role !== "STUDENT" || typeof attemptId !== "string") return { success: false }
  const text = String(heard ?? "").trim().slice(0, 1000)
  const q = String(questionHe ?? "").trim().slice(0, MAX_TTS_CHARS)
  if (!text || !q) return { success: false }
  const attempt = await db.lessonAttempt.findFirst({ where: { id: attemptId, isPreview: false, assignment: { student: { userId: session.user.id } } }, select: { id: true } })
  if (!attempt) return { success: false }
  await saveTalkAnswer(attempt.id, { question: q, heard: text, at: new Date().toISOString() })
  return { success: true }
}
