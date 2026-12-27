import { db } from "@/server/db"
import { generateJson } from "@/lib/ai-json"
import {
  buildKidsGame, KIDS_LESSON_SCHEMA, KIDS_PHRASES_SCHEMA, kidsLessonPrompt, kidsPhrasesPrompt, normalizeKidsWords,
  type KidsLessonData, type KidsWord,
} from "@/lib/kids"
import { buildKidsLetterGame } from "@/lib/kids-letters"
import { playOf, playWords } from "@/lib/kids-play"

/** Picture-word games or alphabet games, depending on the lesson; older children (8–10) get the reading games */
export function buildGameFor(lesson: KidsLessonData, older = false) {
  return lesson.kind === "letters"
    ? buildKidsLetterGame(lesson.letters, older)
    : buildKidsGame(lesson.words, { older, phrases: lesson.phrases })
}

export function toKidsLessonData(r: {
  id: string; kind: string; letters: string[]; title: string; emoji: string; topic: string | null; sortOrder: number
  words: unknown; phrases: unknown; play?: unknown; isActive: boolean
}): KidsLessonData {
  const play = playOf(r.play)
  return {
    id: r.id, kind: play ? "play" : r.kind === "letters" ? "letters" : "words", play, letters: r.letters, title: r.title, emoji: r.emoji,
    topic: r.topic, sortOrder: r.sortOrder, isActive: r.isActive, words: play ? playWords(play.play) : normalizeKidsWords(r.words), phrases: normalizeKidsWords(r.phrases),
  }
}

export async function listKidsLessons(opts: { activeOnly?: boolean } = {}) {
  const rows = await db.kidsLesson.findMany({
    where: opts.activeOnly ? { isActive: true } : {},
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  })
  return rows.map(toKidsLessonData)
}

/** Words with emoji pictures for one topic from the model; nothing is saved */
export async function generateKidsLesson(topic: string, count = 10) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await generateJson<{ title?: string; emoji?: string; words?: unknown }>({
      model: "claude-sonnet-5-5",
      maxTokens: 6000,
      effort: "medium",
      schema: KIDS_LESSON_SCHEMA,
      label: "kids",
      prompt: kidsLessonPrompt(topic, count),
    })
    const words = normalizeKidsWords(raw?.words)
    if (words.length >= 3) {
      return { title: String(raw?.title ?? topic).trim() || topic, emoji: String(raw?.emoji ?? "⭐").trim() || "⭐", words }
    }
  }
  throw new Error("ИИ не подобрал слова. Попробуйте ещё раз или другую тему.")
}

/** Phrases for "собери фразу" from the lesson words; nothing is saved */
export async function generateKidsPhrases(words: KidsWord[], count = 6) {
  const raw = await generateJson<{ phrases?: unknown }>({
    model: "claude-sonnet-5-5",
    maxTokens: 6000,
    effort: "medium",
    schema: KIDS_PHRASES_SCHEMA,
    label: "kids-phrases",
    prompt: kidsPhrasesPrompt(words, count),
  })
  // A phrase needs at least two word cards to put in order
  const phrases = normalizeKidsWords(raw?.phrases)
    .map((p) => ({ ...p, he: p.he.replace(/[.!?]+$/u, "").trim() }))
    .filter((p) => p.he.split(/\s+/).length >= 2)
  if (!phrases.length) throw new Error("ИИ не придумал фразы. Попробуйте ещё раз.")
  return phrases
}
