import { db } from "@/server/db"
import { generateJson } from "@/lib/ai-json"
import { getLevelLabel } from "@/lib/utils"
import { normalizeReading, READING_TEXT_SCHEMA, readingTextPrompt, type ReadingTextData } from "@/lib/reading"

const LEVEL_DESC: Record<string, string> = {
  ZERO: "нулевой (только начали читать)",
  ALEF: "начальный (Алеф)",
  ALEF_PLUS: "начальный+ (Алеф+)",
  BET: "средний (Бет)",
  GIMEL: "средний+ (Гимель)",
  DALET: "продвинутый (Далет)",
  HE: "продвинутый+ (Хей)",
}

/** A new passage with questions from the model; nothing is saved. An incomplete answer is retried once. */
export async function generateReadingText(level: string, topic: string) {
  let last: ReturnType<typeof normalizeReading> & { title: string } = { title: topic, sentences: [], questions: [] }
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await generateJson<{ title?: string; sentences?: unknown; questions?: unknown }>({
      model: "claude-sonnet-5-5",
      maxTokens: 12000,
      effort: "medium",
      schema: READING_TEXT_SCHEMA,
      label: "reading",
      prompt: readingTextPrompt({ level, levelDesc: LEVEL_DESC[level] ?? getLevelLabel(level), topic }),
    })
    last = { title: String(raw?.title ?? topic).trim() || topic, ...normalizeReading(raw?.sentences, raw?.questions) }
    if (last.sentences.length >= 3 && last.questions.length >= 2) return last
  }
  if (!last.sentences.length) throw new Error("ИИ вернул пустой текст. Попробуйте ещё раз.")
  return last
}

export function toReadingTextData(r: {
  id: string; level: string; title: string; topic: string | null; sentences: unknown; questions: unknown; isActive: boolean
}): ReadingTextData {
  return { id: r.id, level: r.level, title: r.title, topic: r.topic, isActive: r.isActive, ...normalizeReading(r.sentences, r.questions) }
}

export async function listReadingTexts(opts: { activeOnly?: boolean } = {}) {
  const rows = await db.readingText.findMany({
    where: opts.activeOnly ? { isActive: true } : {},
    orderBy: [{ level: "asc" }, { createdAt: "asc" }],
  })
  return rows.map(toReadingTextData)
}
