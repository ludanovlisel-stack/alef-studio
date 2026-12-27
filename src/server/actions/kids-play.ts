"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { cyrillicTranslit } from "@/lib/reading"
import { editPlay, PLAY_AGES, playOf, playProblem, playSpoken, playWords } from "@/lib/kids-play"
import { talkAudioKey } from "@/lib/talk"
import { demoBlocked } from "@/server/services/demo"
import { spendDaily } from "@/server/services/ai-quota"
import { voicePlayBatch } from "@/server/services/kids-play"

const fail = (error: string) => ({ success: false as const, error })
/** Phrases voiced a day: about six lessons */
const VOICE_PER_DAY = 300
const BATCH = 6

async function teacher() {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return { error: "Нет доступа" }
  const demo = await demoBlocked()
  return demo ? { error: demo } : { userId: session.user.id }
}

function refresh(id: string) {
  for (const p of ["/teacher/kids", `/teacher/kids/${id}`, "/student/kids", `/student/kids/${id}`, "/student/missions"]) revalidatePath(p)
}

const saveInput = z.object({
  title: z.string().trim().min(1, "Введите название").max(120),
  emoji: z.string().trim().min(1, "Выберите значок урока").max(16),
  sortOrder: z.number().int().min(0).max(10000),
  isActive: z.boolean(),
  ages: z.array(z.enum(PLAY_AGES)),
  edits: z.record(z.string().max(60), z.string().trim().max(600, "Один из текстов слишком длинный")),
})

/** The texts, the age and the visibility of a play lesson; the plot itself does not change */
export async function saveKidsPlay(id: string, input: z.input<typeof saveInput>) {
  const t = await teacher()
  if (!t.userId) return fail(t.error!)
  const parsed = saveInput.safeParse(input)
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Проверьте поля")
  const row = await db.kidsLesson.findUnique({ where: { id: String(id) }, select: { play: true } })
  const data = playOf(row?.play)
  if (!data) return fail("Урок не найден")
  const d = parsed.data
  if (d.isActive && !d.ages.length) return fail("Выберите, каким детям показывать урок")
  const edits = Object.fromEntries(Object.entries(d.edits).map(([k, v]) => [k, /\.translitF?$/.test(k) ? cyrillicTranslit(v) : v.normalize("NFC")]))
  const play = { ...editPlay(data.play, edits), title: d.title }
  const problem = playProblem(play)
  if (problem) return fail(problem)
  // The recordings of phrases that are no longer in the lesson go; the files themselves stay in the store
  const spoken = new Set(playSpoken(play).map((x) => talkAudioKey(x)))
  const audio = Object.fromEntries(Object.entries(data.audio).filter(([k]) => spoken.has(k)))
  await db.kidsLesson.update({
    where: { id: String(id) },
    data: { title: d.title, emoji: d.emoji, sortOrder: d.sortOrder, isActive: d.isActive, words: playWords(play) as never, play: { ages: d.ages, audio, play } as never },
  })
  refresh(String(id))
  return { success: true as const }
}

/** Paid once per phrase: the next few phrases without a recording. The page calls it until nothing is left */
export async function voiceKidsPlay(id: string) {
  const t = await teacher()
  if (!t.userId) return fail(t.error!)
  if (!(await spendDaily("kids-voice", t.userId, VOICE_PER_DAY, BATCH))) return fail("На сегодня озвучка закончилась, продолжим завтра")
  const { done, left } = await voicePlayBatch(String(id), BATCH)
  if (!done && left) return fail("Не получилось озвучить. Попробуйте позже")
  if (!left) refresh(String(id))
  return { success: true as const, left }
}
