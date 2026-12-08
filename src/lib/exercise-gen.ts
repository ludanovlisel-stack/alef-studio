import {
  exercisesSchemaFor, generateJsonList, isCompleteExercise, repairExercise, type GeneratedExercise,
} from "@/lib/ai-json"
import type { LessonWriter } from "@/lib/openai"
import { exerciseMix, exercisesPrompt, isLetterLesson, type Kind, type LessonMaterial } from "@/lib/lesson-method"

export const EXERCISE_MODEL = { model: "claude-sonnet-5-5", effort: "medium" as const }

/** Most exercises and flashcards one request may ask for: each five exercises is a paid AI call */
export const MAX_EXERCISES = 15
export const MAX_FLASHCARDS = 25

/** A count from the browser as a whole number within [min, max]; anything else gives the fallback */
export function clampCount(value: unknown, min: number, max: number, fallback: number) {
  const n = Math.floor(Number(value))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

/**
 * A lesson's exercises in a mix of kinds, easy to hard. The mix is split into parts of at most five kinds
 * (the API's limit on one schema), generated in parallel and joined back in order.
 */
export async function generateLessonExercises(opts: {
  count: number; title: string; level: string; topic: string
  material?: LessonMaterial | null; context?: string; onProgress?: () => void; exclude?: Kind[]
  /** Exercises the lesson already has («title: question»): a new batch must not ask the same again */
  existing?: string[]
  /** Who writes them: Claude (default) or ChatGPT */
  writer?: LessonWriter
}): Promise<GeneratedExercise[]> {
  const existing = (opts.existing ?? []).slice(-60)
  const context = (opts.context ?? "") + (existing.length
    ? `\n\nВ УРОКЕ УЖЕ ЕСТЬ ЭТИ УПРАЖНЕНИЯ. Не повторяй их вопросы и не задавай тот же вопрос другими словами — бери другие слова урока, другие фразы и другие стороны правила:\n${existing.map((e) => `- ${e}`).join("\n")}`
    : "")
  const mix = exerciseMix(clampCount(opts.count, 1, MAX_EXERCISES, 8), opts.level, !!opts.material?.phrases.length, opts.exclude, isLetterLesson(opts.title, opts.topic))
  const parts = Math.ceil(mix.length / 5)
  const size = Math.ceil(mix.length / parts)
  const chunks = Array.from({ length: parts }, (_, i) => mix.slice(i * size, (i + 1) * size)).filter((c) => c.length)
  const results = await Promise.all(chunks.map((kinds) => generateJsonList<GeneratedExercise>({
    ...EXERCISE_MODEL,
    writer: opts.writer,
    maxTokens: 10000,
    schema: exercisesSchemaFor([...new Set(kinds)]),
    key: "exercises",
    onProgress: opts.onProgress,
    prompt: exercisesPrompt({ ...opts, context, kinds }),
  })))
  const all = results.flat().map(repairExercise) as GeneratedExercise[]
  const bad = all.filter((e) => !isCompleteExercise(e))
  if (bad.length) console.warn("[exercises] dropped", bad.length, "of", all.length, JSON.stringify(bad).slice(0, 4000))
  // Parts are generated apart, so two of them can come up with the very same task
  const seen = new Set<string>()
  const asked = new Set(existing.map((e) => questionKey(e.slice(e.indexOf(": ") + 2))).filter(Boolean))
  return all.filter(isCompleteExercise).filter((e) => {
    const key = JSON.stringify(e, (k, v) => (k === "titleRu" || k === "instructions" || k === "explanation" ? undefined : v))
    const q = questionKey(questionText(e))
    if (seen.has(key) || (q && asked.has(q))) return false
    seen.add(key)
    if (q) asked.add(q)
    return true
  })
}

const QUESTION_FIELDS = ["question", "textHe", "sentenceHe", "source", "word", "prompt", "transcript", "instruction", "sentence", "verb"]

/** The text an exercise asks about, whether a fresh AI exercise or a stored one */
export function questionText(ex: unknown): string {
  const o = ex as Record<string, unknown> | null
  if (!o || typeof o !== "object") return ""
  for (const k of QUESTION_FIELDS) if (typeof o[k] === "string" && o[k]) return o[k] as string
  return o.content ? questionText(o.content) : ""
}

// Same question whatever the vowel points, punctuation and spacing
const questionKey = (t: string) => t.normalize("NFC").replace(/[֑-ׇ]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().toLowerCase()
