import { jsonrepair } from "jsonrepair"
import { getAI } from "@/lib/ai"
import { fixIvrit } from "@/lib/ivrit-wording"
import { fixScripts, mapStrings } from "@/lib/script-fix"
import { TEACHER_NOTE_PREFIX } from "@/lib/teacher-notes"
import { openaiJson, type LessonWriter } from "@/lib/openai"

// Structured outputs (output_config.format) make the API emit schema-valid JSON,
// so quotes inside Hebrew/Russian text can no longer break parsing.

const str = { type: "string" } as const
const strArray = { type: "array", items: str } as const

export const LESSON_BLOCKS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["blocks"],
  properties: {
    blocks: {
      type: "array",
      items: {
        anyOf: [
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "text"],
            properties: { type: { type: "string", enum: ["heading", "text", "tip", "teacher"] }, text: str },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "he", "transliteration", "ru"],
            properties: { type: { type: "string", enum: ["example"] }, he: str, transliteration: str, ru: str },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "headers", "rows"],
            properties: {
              type: { type: "string", enum: ["table"] },
              headers: strArray,
              rows: { type: "array", items: strArray },
            },
          },
        ],
      },
    },
  },
}

// Every exercise kind the AI may produce. Each one is stored as one of the site's exercise types (see exerciseRecord).
const exerciseKind = (kind: string, fields: Record<string, unknown>) => ({
  type: "object",
  additionalProperties: false,
  required: ["kind", "titleRu", "instructions", ...Object.keys(fields), "explanation"],
  properties: { kind: { type: "string", enum: [kind] }, titleRu: str, instructions: str, ...fields, explanation: str },
})
const obj = (fields: Record<string, unknown>) => ({
  type: "object", additionalProperties: false, required: Object.keys(fields), properties: fields,
})

export const EXERCISES_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["exercises"],
  properties: {
    exercises: {
      type: "array",
      items: {
        anyOf: [
          exerciseKind("choice", { content: obj({ question: str, options: strArray }), correctAnswer: obj({ answer: str }) }),
          exerciseKind("multi", { question: str, options: strArray, answers: strArray }),
          exerciseKind("fill", { textHe: str, textRu: str, answers: strArray }),
          exerciseKind("match", { pairs: { type: "array", items: obj({ he: str, ru: str }) } }),
          exerciseKind("order", { items: strArray }),
          exerciseKind("sentence", { translationRu: str, sentenceHe: str }),
          exerciseKind("translate", { direction: { type: "string", enum: ["ru-he", "he-ru"] }, source: str, answer: str, alternatives: strArray, hint: str }),
          exerciseKind("error", { sentenceHe: str, wrongWord: str, correctWord: str, correctSentence: str, hint: str }),
          exerciseKind("verb", { verb: str, person: str, tense: str, form: str, alternatives: strArray }),
          exerciseKind("letter", { question: str, letters: strArray, answer: str }),
          exerciseKind("vowels", { word: str, translationRu: str, options: strArray }),
          exerciseKind("dialogue", { context: str, lines: { type: "array", items: obj({ speaker: str, text: str, isBlank: { type: "boolean" }, hint: str }) } }),
          exerciseKind("written", { prompt: str, minWords: { type: "integer" }, hints: strArray, sampleAnswer: str }),
          exerciseKind("listening", { transcript: str, question: str, options: strArray, answer: str }),
        ],
      },
    },
  },
}

/** The exercises schema narrowed to some kinds: the API refuses a grammar with more than about six of them */
export function exercisesSchemaFor(kinds: string[]) {
  const variants = (EXERCISES_SCHEMA.properties.exercises.items.anyOf as Array<{ properties: { kind: { enum: string[] } } }>)
    .filter((v) => kinds.includes(v.properties.kind.enum[0]))
  return { ...EXERCISES_SCHEMA, properties: { exercises: { type: "array", items: { anyOf: variants } } } }
}

export const FLASHCARDS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["flashcards"],
  properties: {
    flashcards: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["wordHe", "wordHeVowels", "translationRu", "transliteration", "partOfSpeech", "exampleHe", "exampleRu", "exampleTranslit"],
        properties: {
          wordHe: str, wordHeVowels: str, translationRu: str, transliteration: str, partOfSpeech: str,
          exampleHe: str, exampleRu: str, exampleTranslit: str,
        },
      },
    },
  },
}

export type LessonBlock =
  | { type: "heading" | "text" | "tip" | "teacher"; text: string }
  | { type: "example"; he: string; transliteration: string; ru: string }
  | { type: "table"; headers: string[]; rows: string[][] }

type Base = { titleRu: string; instructions: string; explanation: string }
export type GeneratedExercise = Base & (
  | { kind: "choice"; content: { question: string; options: string[] }; correctAnswer: { answer: string } }
  | { kind: "multi"; question: string; options: string[]; answers: string[] }
  | { kind: "fill"; textHe: string; textRu: string; answers: string[] }
  | { kind: "match"; pairs: Array<{ he: string; ru: string }> }
  | { kind: "order"; items: string[] }
  | { kind: "sentence"; translationRu: string; sentenceHe: string }
  | { kind: "translate"; direction: "ru-he" | "he-ru"; source: string; answer: string; alternatives: string[]; hint: string }
  | { kind: "error"; sentenceHe: string; wrongWord: string; correctWord: string; correctSentence: string; hint: string }
  | { kind: "verb"; verb: string; person: string; tense: string; form: string; alternatives: string[] }
  | { kind: "letter"; question: string; letters: string[]; answer: string }
  | { kind: "vowels"; word: string; translationRu: string; options: string[] }
  | { kind: "dialogue"; context: string; lines: Array<{ speaker: string; text: string; isBlank: boolean; hint: string }> }
  | { kind: "written"; prompt: string; minWords: number; hints: string[]; sampleAnswer: string }
  | { kind: "listening"; transcript: string; question: string; options: string[]; answer: string }
)

export type GeneratedFlashcard = {
  wordHe: string
  wordHeVowels: string
  translationRu: string
  transliteration?: string
  partOfSpeech: string
  exampleHe: string
  exampleRu: string
  exampleTranslit?: string
}

const POINTS = /[\u0591-\u05C7]/g
const stripPoints = (t: string) => t.replace(POINTS, "")
const shuffled = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5)
const words = (t: string) => t.trim().split(/\s+/)
const filled = (a: unknown): a is string[] => Array.isArray(a) && a.every((x) => typeof x === "string" && x.trim() !== "")

// Shape stored in the Exercise table for each generated kind
export function exerciseRecord(ex: GeneratedExercise) {
  const base = { titleRu: ex.titleRu, instructions: ex.instructions, explanation: ex.explanation || null }
  switch (ex.kind) {
    case "sentence":
      return { ...base, type: "SENTENCE_BUILD" as const,
        content: { words: words(ex.sentenceHe), instruction: `Соберите фразу: «${ex.translationRu}»` },
        correctAnswer: { sentence: words(ex.sentenceHe).join(" ") } }
    case "multi":
      return { ...base, type: "MULTIPLE_CHOICE" as const,
        content: { question: ex.question, options: ex.options }, correctAnswer: { answers: ex.answers } }
    case "fill":
      return { ...base, type: "FILL_BLANK" as const,
        content: { text: ex.textHe, textRu: ex.textRu || undefined }, correctAnswer: { answers: ex.answers } }
    case "match": {
      const pairs = ex.pairs.map((p) => ({ left: p.he, right: p.ru }))
      return { ...base, type: "MATCHING" as const, content: { pairs }, correctAnswer: { pairs } }
    }
    case "order":
      return { ...base, type: "DRAG_ORDER" as const,
        content: { words: shuffled(ex.items) }, correctAnswer: { order: ex.items } }
    case "translate": {
      const toHe = ex.direction === "ru-he"
      return { ...base, type: "TRANSLATE" as const,
        content: { source: ex.source, sourceLang: toHe ? "ru" : "he", targetLang: toHe ? "he" : "ru", hint: ex.hint || undefined },
        correctAnswer: { answer: ex.answer, alternatives: ex.alternatives.filter(Boolean) } }
    }
    case "error":
      return { ...base, type: "ERROR_CORRECTION" as const,
        content: { text: ex.sentenceHe, hint: ex.hint || undefined },
        // The fixed word is enough; the whole corrected sentence counts too
        correctAnswer: { correction: ex.correctWord, alternatives: [ex.correctSentence] } }
    case "verb":
      return { ...base, type: "VERB_FORM" as const,
        content: { verb: ex.verb, instruction: "Напишите нужную форму глагола", person: ex.person || undefined, tense: ex.tense || undefined },
        correctAnswer: { form: ex.form, alternatives: ex.alternatives.filter(Boolean) } }
    case "letter":
      return { ...base, type: "LETTER_EXERCISE" as const,
        content: { letters: ex.letters, instruction: ex.question, mode: "identify" }, correctAnswer: { answer: ex.answer } }
    case "vowels":
      return { ...base, type: "VOWEL_EXERCISE" as const,
        content: { word: ex.word, wordWithoutVowels: stripPoints(ex.word), instruction: `«${ex.translationRu}» — как правильно поставить огласовки?`, options: shuffled(ex.options) },
        correctAnswer: { answer: ex.word } }
    case "dialogue": {
      let blank = 0
      const lines = ex.lines.map((l) => ({
        speaker: l.speaker, text: l.text, isBlank: l.isBlank,
        ...(l.isBlank ? { blankIndex: blank++, hint: l.hint || undefined } : {}),
      }))
      return { ...base, type: "DIALOGUE" as const,
        content: { lines, context: ex.context || undefined },
        correctAnswer: { answers: ex.lines.filter((l) => l.isBlank).map((l) => l.text) } }
    }
    case "written":
      return { ...base, type: "WRITTEN" as const,
        content: { prompt: ex.prompt, minWords: ex.minWords > 0 ? ex.minWords : undefined, hints: ex.hints.filter(Boolean) },
        correctAnswer: { sampleAnswer: ex.sampleAnswer } }
    case "listening":
      return { ...base, type: "LISTENING" as const,
        content: { transcript: ex.transcript, question: ex.question, options: ex.options }, correctAnswer: { answer: ex.answer } }
    default:
      return { ...base, type: "SINGLE_CHOICE" as const, content: ex.content, correctAnswer: ex.correctAnswer }
  }
}

// Flashcards have no transliteration column; surface it next to part of speech and the example translation
export function flashcardRecord(card: GeneratedFlashcard) {
  const pos = [card.partOfSpeech, card.transliteration].filter(Boolean).join(" · ")
  const exampleRu = card.exampleRu
    ? card.exampleTranslit ? `${card.exampleRu} (${card.exampleTranslit})` : card.exampleRu
    : null
  return {
    wordHe: card.wordHe,
    wordHeVowels: card.wordHeVowels || null,
    translationRu: card.translationRu,
    partOfSpeech: pos || null,
    exampleHe: card.exampleHe || null,
    exampleRu,
  }
}

export async function generateJsonList<T>(opts: GenerateJsonOptions & { key: string }): Promise<T[]> {
  const parsed = await generateJson<Record<string, unknown>>({ ...opts, label: opts.key })
  const items = parsed?.[opts.key]
  const list = Array.isArray(items) ? (items as T[]) : []
  // Flashcards sometimes come back without the reading; students need it on every card
  return opts.key === "flashcards" ? (await withTransliteration(list as GeneratedFlashcard[], opts.writer)) as T[] : list
}

const READINGS_SCHEMA = {
  type: "object", additionalProperties: false, required: ["items"],
  properties: {
    items: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["n", "transliteration", "exampleTranslit"],
        properties: { n: { type: "integer" }, transliteration: str, exampleTranslit: str },
      },
    },
  },
}

/** Fills in the Russian-letter reading of words (and their examples) where it is missing */
export async function withTransliteration<C extends { wordHe: string; wordHeVowels?: string | null; exampleHe?: string | null; transliteration?: string; exampleTranslit?: string }>(cards: C[], writer?: LessonWriter): Promise<C[]> {
  const missing = cards.map((c, n) => ({ c, n })).filter(({ c }) => c.wordHe && !c.transliteration?.trim())
  if (!missing.length) return cards
  try {
    const res = await generateJson<{ items: Array<{ n: number; transliteration: string; exampleTranslit: string }> }>({
      model: "claude-sonnet-5-5", writer, maxTokens: 12000, effort: "high", schema: READINGS_SCHEMA, label: "readings",
      prompt: `Для каждого слова на иврите напиши, как его произносят в современном израильском иврите, русскими буквами с ударением (знак ́ над ударной гласной).

Правила:
- Читай строго по огласовкам и буквам: בּ (с точкой) = «б», ב (без точки) = «в» — в том числе в конце слова: כֶּלֶב = «ке́лев»; כּ = «к», כ и ך = «х»; פּ = «п», פ и ף = «ф»; ח = «х»; ה в начале слова = «х», и артикль הַ читается «ха»: הַכֶּלֶב = «хаке́лев», הַבַּיִת = «хаба́йит»; ה в конце слова после гласной не читается; ע и א сами по себе не читаются; ו как гласная = «о» (וֹ) или «у» (וּ); שׁ = «ш», שׂ = «с»; צ = «ц».
- Ударение: в большинстве слов на последнем слоге (שָׁלוֹם = «шало́м», תַּלְמִיד = «талми́д»); в сеголатных словах и словах на ־ָא/־ַיִת — на предпоследнем: סֵפֶר = «се́фер», יֶלֶד = «е́лед», אִמָּא = «и́ма», אַבָּא = «а́ба», בַּיִת = «ба́йит», דֶּלֶת = «де́лет».
- Удвоенные согласные (дагеш хазак) не удваивай: נִקּוּד = «нику́д».
- Отдельные буквы и их названия: как называется буква (אָלֶף = «а́леф»).
exampleTranslit — так же чтение примера целиком (пустая строка, если примера нет). n — номер слова из списка.

${missing.map(({ c, n }) => `${n}. ${c.wordHeVowels || c.wordHe}${c.exampleHe ? ` | пример: ${c.exampleHe}` : ""}`).join("\n")}`,
    })
    const byN = new Map((res?.items ?? []).map((i) => [i.n, i]))
    return cards.map((c, n) => {
      const r = byN.get(n)
      if (!r || c.transliteration?.trim()) return c
      return { ...c, transliteration: r.transliteration.trim(), exampleTranslit: c.exampleTranslit?.trim() || r.exampleTranslit.trim() }
    })
  } catch (err) {
    console.warn("[ai] readings for flashcards failed", err)
    return cards
  }
}

interface GenerateJsonOptions {
  model: string
  maxTokens: number
  prompt: string
  schema: Record<string, unknown>
  effort?: "low" | "medium" | "high"
  onProgress?: () => void
  /** Who writes the answer: Claude (default) or ChatGPT */
  writer?: LessonWriter
}

/** One schema-valid JSON object from the model (null only if the output could not be parsed at all) */
export async function generateJson<T>(opts: GenerateJsonOptions & { label?: string }): Promise<T | null> {
  const answer = opts.writer === "chatgpt" ? await openaiJson(opts) : await claudeJson(opts)
  let text = answer.text
  const stopReason = answer.stopReason

  if (stopReason === "refusal") {
    throw new Error("ИИ отказался выполнять запрос. Попробуйте переформулировать тему.")
  }

  // Wording fixes only touch Russian words, never JSON quotes or structure
  text = fixIvrit(text)

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    // Only reachable when output was cut by max_tokens: keep the complete items
    try {
      parsed = JSON.parse(jsonrepair(text))
    } catch {
      throw new Error(`Не удалось разобрать ответ ИИ (причина остановки: ${stopReason ?? "неизвестна"})`)
    }
  }
  if (stopReason === "max_tokens") {
    console.warn(`[ai] ${opts.label ?? "json"}: output hit max_tokens (${opts.maxTokens}); last item may be incomplete`)
  }

  // A Russian letter inside a Hebrew word, a Latin one inside a Russian reading: mended here, before anything is saved
  return mapStrings(parsed, fixScripts) as T | null
}

async function claudeJson(opts: GenerateJsonOptions): Promise<{ text: string; stopReason: string | null }> {
  const stream = await getAI().messages.create({
    model: opts.model,
    max_tokens: opts.maxTokens,
    stream: true,
    output_config: {
      format: { type: "json_schema", schema: opts.schema },
      ...(opts.effort ? { effort: opts.effort } : {}),
    },
    messages: [{ role: "user", content: opts.prompt }],
  })

  let text = ""
  let stopReason: string | null = null
  let lastPing = Date.now()
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      text += event.delta.text
    } else if (event.type === "message_delta") {
      stopReason = event.delta.stop_reason
    }
    // Thinking produces no text for a while; keep the client's progress alive regardless
    if (opts.onProgress && Date.now() - lastPing > 2000) {
      opts.onProgress()
      lastPing = Date.now()
    }
  }

  return { text, stopReason }
}

export function blocksToTiptap(blocks: LessonBlock[]): object {
  const content: object[] = []
  for (const b of blocks) {
    if (b.type === "heading") {
      if (b.text) content.push({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: b.text }] })
    } else if (b.type === "text") {
      for (const line of (b.text ?? "").split(/\n+/).filter(Boolean)) {
        content.push({ type: "paragraph", content: [{ type: "text", text: line }] })
      }
    } else if (b.type === "tip") {
      if (b.text) content.push({ type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: b.text }] }] })
    } else if (b.type === "teacher") {
      // Only the teacher sees these (see teacher-notes.ts)
      const text = (b.text ?? "").replace(/^\s*(🔒\s*)?для преподавателя\s*[:.·—-]?\s*/i, "").trim()
      if (text) content.push({ type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: `${TEACHER_NOTE_PREFIX}: ${text}` }] }] })
    } else if (b.type === "example") {
      const parts: object[] = []
      if (b.he) parts.push({ type: "text", text: b.he, marks: [{ type: "bold" }] })
      if (b.transliteration) parts.push({ type: "text", text: ` [${b.transliteration}]` })
      if (b.ru) parts.push({ type: "text", text: ` — ${b.ru}` })
      if (parts.length) content.push({ type: "paragraph", content: parts })
    } else if (b.type === "table") {
      const headers = b.headers ?? []
      const rows = (b.rows ?? []).filter((r) => Array.isArray(r) && r.some(Boolean))
      if (headers.length) {
        content.push({ type: "paragraph", content: [{ type: "text", text: headers.join("   |   "), marks: [{ type: "bold" }] }] })
      }
      const items = rows.map((row) => ({
        type: "listItem",
        content: [{ type: "paragraph", content: [{ type: "text", text: row.join("   |   ") }] }],
      }))
      if (items.length) content.push({ type: "bulletList", content: items })
    }
  }
  if (!content.length) content.push({ type: "paragraph" })
  return { type: "doc", content }
}

/** Small slips the model makes that can be mended instead of losing the exercise */
export function repairExercise(ex: unknown): unknown {
  const e = ex as Record<string, any> | null // eslint-disable-line @typescript-eslint/no-explicit-any
  if (e?.kind === "vowels" && typeof e.word === "string" && Array.isArray(e.options)) {
    // A "wrong" variant with other letters is not a vowel question: keep only the ones spelled like the word
    const options = e.options.filter((o: unknown) => typeof o === "string" && stripPoints(o) === stripPoints(e.word))
    return { ...e, options: options.includes(e.word) ? options : [e.word, ...options] }
  }
  return ex
}

/** Drops exercises the model left unfinished or made unanswerable (an answer missing from its options, etc.) */
export function isCompleteExercise(ex: unknown): ex is GeneratedExercise {
  const e = ex as Record<string, any> | null // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!e?.titleRu || !e.instructions) return false
  const distinct = (a: string[]) => new Set(a).size === a.length
  switch (e.kind) {
    case "choice": {
      const options = e.content?.options
      return !!e.content?.question && filled(options) && options.length >= 2 && distinct(options) && options.includes(e.correctAnswer?.answer)
    }
    case "sentence":
      return typeof e.sentenceHe === "string" && words(e.sentenceHe).length >= 3 && !!e.translationRu
    case "multi":
      return !!e.question && filled(e.options) && filled(e.answers) && distinct(e.options) && e.answers.length >= 2 &&
        e.answers.length < e.options.length && e.answers.every((a: string) => e.options.includes(a))
    case "fill": {
      const blanks = typeof e.textHe === "string" ? e.textHe.split("___").length - 1 : 0
      return blanks >= 1 && filled(e.answers) && e.answers.length === blanks
    }
    case "match":
      return Array.isArray(e.pairs) && e.pairs.length >= 3 && e.pairs.every((p: { he?: string; ru?: string }) => p?.he && p?.ru) &&
        distinct(e.pairs.map((p: { he: string }) => p.he)) && distinct(e.pairs.map((p: { ru: string }) => p.ru))
    case "order":
      return filled(e.items) && e.items.length >= 3 && distinct(e.items)
    case "translate":
      return !!e.source && !!e.answer && Array.isArray(e.alternatives)
    case "error":
      return !!e.sentenceHe && !!e.wrongWord && !!e.correctWord && !!e.correctSentence &&
        stripPoints(e.wrongWord) !== stripPoints(e.correctWord) && e.sentenceHe.includes(e.wrongWord)
    case "verb":
      return !!e.verb && !!e.form && Array.isArray(e.alternatives)
    case "letter":
      return !!e.question && filled(e.letters) && e.letters.length >= 2 && distinct(e.letters) && e.letters.includes(e.answer)
    case "vowels":
      return !!e.word && filled(e.options) && e.options.length >= 2 && distinct(e.options) && e.options.includes(e.word) &&
        e.options.every((o: string) => stripPoints(o) === stripPoints(e.word))
    case "dialogue":
      return Array.isArray(e.lines) && e.lines.length >= 3 && e.lines.every((l: { speaker?: string; text?: string }) => l?.speaker && l?.text) &&
        e.lines.some((l: { isBlank?: boolean }) => l.isBlank)
    case "written":
      return !!e.prompt && !!e.sampleAnswer
    case "listening":
      return !!e.transcript && !!e.question && filled(e.options) && e.options.length >= 2 && distinct(e.options) && e.options.includes(e.answer)
    default:
      return false
  }
}

export function isCompleteFlashcard(c: Partial<GeneratedFlashcard> | null | undefined): c is GeneratedFlashcard {
  return !!(c?.wordHe && c.translationRu)
}
