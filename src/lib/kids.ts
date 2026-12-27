// Picture lessons for young children (from 6). A lesson is a handful of words, each with an emoji picture;
// the games are built from those words, so the teacher only edits the word list.
import { shuffle } from "@/lib/shuffle"
import { cyrillicTranslit } from "@/lib/reading"

export interface KidsWord {
  he: string // with nikud
  translit: string
  ru: string
  emoji: string
}

export type KidsStep =
  | { kind: "meet"; word: KidsWord; index: number; total: number }
  | { kind: "pick-picture"; word: KidsWord; options: KidsWord[] }
  | { kind: "pick-word"; word: KidsWord; options: KidsWord[] }
  | { kind: "pairs"; words: KidsWord[] }
  | { kind: "balloons"; word: KidsWord; options: KidsWord[] }
  /** A picture with a word: is it the right word? */
  | { kind: "true-false"; word: KidsWord; shown: KidsWord }
  /** Say the word aloud; the teacher listens, nothing is graded */
  | { kind: "say"; word: KidsWord }
  /** Older children: read the word (no picture, no sound) and find its picture */
  | { kind: "read-word"; word: KidsWord; options: KidsWord[] }
  /** Older children: put the word cards of a phrase in order */
  | { kind: "build-phrase"; phrase: KidsWord }

/** Movement breaks between the parts of a long lesson */
export type KidsBreak =
  | { kind: "count"; upTo: number }
  | { kind: "find-home"; emojis: string[] }
  | { kind: "air-draw"; letters: string[] }

/** A 45–60 minute lesson: three parts with a break after the first two */
export interface KidsGame {
  parts: Array<Array<KidsStep | import("@/lib/kids-letters").KidsLetterStep>>
  breaks: KidsBreak[]
}

export interface KidsLessonData {
  id: string
  /** Short phrases from the lesson words, for 8–10 year olds */
  phrases: KidsWord[]
  /** play — a tale, a case, a shop or a race: everything is in `play` */
  kind: "words" | "letters" | "play"
  play?: import("@/lib/kids-play").PlayData | null
  letters: string[]
  title: string
  emoji: string
  topic: string | null
  sortOrder: number
  words: KidsWord[]
  isActive: boolean
}

export function normalizeKidsWords(raw: unknown): KidsWord[] {
  return (Array.isArray(raw) ? raw : [])
    .map((w) => w as Partial<KidsWord>)
    .map((w) => ({
      he: String(w.he ?? "").trim(),
      translit: cyrillicTranslit(String(w.translit ?? "")),
      ru: String(w.ru ?? "").trim(),
      emoji: String(w.emoji ?? "").trim(),
    }))
    .filter((w) => w.he && w.ru && w.emoji)
}

/** The other words of the lesson as wrong answers, so the child chooses between known pictures */
export function withDistractors(word: KidsWord, words: KidsWord[], n: number): KidsWord[] {
  const others = shuffle(words.filter((w) => w.he !== word.he && w.emoji !== word.emoji)).slice(0, n)
  return shuffle([word, ...others])
}

function trueFalse(word: KidsWord, words: KidsWord[]): KidsStep {
  // Half of the time the picture gets its own word, otherwise another word of the lesson
  const other = shuffle(words.filter((w) => w.he !== word.he))[0]
  return { kind: "true-false", word, shown: Math.random() < 0.5 || !other ? word : other }
}

/** One part of the lesson: new words are met, then played with in every kind of game */
function learnPart(part: KidsWord[], all: KidsWord[], offset: number): KidsStep[] {
  const steps: KidsStep[] = part.map((word, i) => ({ kind: "meet", word, index: offset + i, total: all.length }))
  for (const w of shuffle(part)) steps.push({ kind: "pick-picture", word: w, options: withDistractors(w, all, 2) })
  for (const w of shuffle(part).slice(0, 3)) steps.push(trueFalse(w, all))
  for (const w of shuffle(part).slice(0, 3)) steps.push({ kind: "say", word: w })
  if (part.length >= 3) steps.push({ kind: "pairs", words: shuffle(part).slice(0, 4) })
  for (const w of shuffle(part).slice(0, 3)) steps.push({ kind: "pick-word", word: w, options: withDistractors(w, all, 2) })
  return steps
}

/** The last part: every word again, by ear and in the harder games */
function reviewPart(all: KidsWord[]): KidsStep[] {
  const steps: KidsStep[] = []
  for (const w of shuffle(all).slice(0, 5)) steps.push({ kind: "pick-picture", word: w, options: withDistractors(w, all, 2) })
  for (const w of shuffle(all).slice(0, 4)) steps.push({ kind: "pick-word", word: w, options: withDistractors(w, all, 2) })
  if (all.length >= 4) steps.push({ kind: "pairs", words: shuffle(all).slice(0, Math.min(6, all.length)) })
  for (const w of shuffle(all).slice(0, 3)) steps.push(trueFalse(w, all))
  for (const w of shuffle(all).slice(0, 4)) {
    steps.push({ kind: "balloons", word: w, options: withDistractors(w, all, Math.min(4, all.length - 1)) })
  }
  for (const w of shuffle(all).slice(0, 3)) steps.push({ kind: "say", word: w })
  return steps
}

/* ---------- Older children (8–10): reading words and building phrases ---------- */

function learnPartOlder(part: KidsWord[], all: KidsWord[], offset: number, phrases: KidsWord[]): KidsStep[] {
  const steps: KidsStep[] = part.map((word, i) => ({ kind: "meet", word, index: offset + i, total: all.length }))
  for (const w of shuffle(part)) steps.push({ kind: "read-word", word: w, options: withDistractors(w, all, 2) })
  for (const w of shuffle(part).slice(0, 2)) steps.push({ kind: "pick-word", word: w, options: withDistractors(w, all, 2) })
  for (const w of shuffle(part).slice(0, 2)) steps.push(trueFalse(w, all))
  for (const ph of phrases) steps.push({ kind: "build-phrase", phrase: ph })
  if (part.length >= 3) steps.push({ kind: "pairs", words: shuffle(part).slice(0, 4) })
  for (const w of shuffle(part).slice(0, 2)) steps.push({ kind: "pick-word", word: w, options: withDistractors(w, all, 2) })
  return steps
}

function reviewPartOlder(all: KidsWord[], phrases: KidsWord[]): KidsStep[] {
  const steps: KidsStep[] = []
  for (const w of shuffle(all).slice(0, 3)) steps.push({ kind: "pick-word", word: w, options: withDistractors(w, all, 2) })
  for (const w of shuffle(all).slice(0, 4)) steps.push({ kind: "read-word", word: w, options: withDistractors(w, all, 2) })
  for (const ph of shuffle(phrases).slice(0, 3)) steps.push({ kind: "build-phrase", phrase: ph })
  if (all.length >= 4) steps.push({ kind: "pairs", words: shuffle(all).slice(0, Math.min(6, all.length)) })
  for (const w of shuffle(all).slice(0, 2)) steps.push(trueFalse(w, all))
  for (const w of shuffle(all).slice(0, 3)) {
    steps.push({ kind: "balloons", word: w, options: withDistractors(w, all, Math.min(4, all.length - 1)) })
  }
  // Saying a whole phrase is the hardest step: it comes last
  for (const ph of shuffle(phrases).slice(0, 2)) steps.push({ kind: "say", word: ph })
  return steps
}

/**
 * About 60 screens and two movement breaks — a 45–60 minute lesson with the teacher.
 * With 8+ words the first two parts each teach half of them; with fewer words
 * both parts go over all of them and the second one mixes the order.
 * Older children (8–10) read the words instead of matching heard words to pictures, and build phrases.
 */
export function buildKidsGame(words: KidsWord[], opts: { older?: boolean; phrases?: KidsWord[] } = {}): KidsGame {
  if (words.length < 3) return { parts: [words.map((word, index) => ({ kind: "meet", word, index, total: words.length }))], breaks: [] }
  const half = Math.ceil(words.length / 2)
  const [a, b] = words.length >= 8 ? [words.slice(0, half), words.slice(half)] : [words, shuffle(words)]
  const offsetB = words.length >= 8 ? half : 0
  if (opts.older) {
    const phrases = opts.phrases ?? []
    const ph = Math.ceil(phrases.length / 2)
    return {
      parts: [learnPartOlder(a, words, 0, phrases.slice(0, ph)), learnPartOlder(b, words, offsetB, phrases.slice(ph)), reviewPartOlder(words, phrases)],
      breaks: [{ kind: "count", upTo: 10 }, { kind: "find-home", emojis: words.map((w) => w.emoji) }],
    }
  }
  return {
    parts: [learnPart(a, words, 0), learnPart(b, words, offsetB), reviewPart(words)],
    breaks: [{ kind: "count", upTo: 5 }, { kind: "find-home", emojis: words.map((w) => w.emoji) }],
  }
}

/** Stars by the share of mistakes over the whole lesson; every finished lesson earns at least one */
export function starsFor(mistakes: number, screens = 15) {
  const rate = mistakes / Math.max(1, screens)
  return rate <= 0.08 ? 3 : rate <= 0.25 ? 2 : 1
}

const str = { type: "string" } as const
export const KIDS_LESSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "emoji", "words"],
  properties: {
    title: str,
    emoji: str,
    words: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["he", "translit", "ru", "emoji"],
        properties: { he: str, translit: str, ru: str, emoji: str },
      },
    },
  },
}

const phraseItem = {
  type: "object",
  additionalProperties: false,
  required: ["he", "translit", "ru", "emoji"],
  properties: { he: str, translit: str, ru: str, emoji: str },
}
export const KIDS_PHRASES_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["phrases"],
  properties: { phrases: { type: "array", items: phraseItem } },
}

/** Short phrases built from a lesson's words, for children of 8–10 who start reading */
export function kidsPhrasesPrompt(words: KidsWord[], count = 6) {
  return `Ты методист по ивриту для детей 8–10 лет, родной язык — русский. Вот слова урока:
${words.map((w) => `${w.he} — ${w.ru}`).join("\n")}

Придумай ровно ${count} коротких фраз (2–4 слова) для игры «собери фразу»:
- в каждой фразе одно-два слова из этого списка, остальные — самые простые: זֶה, זֹאת, יֵשׁ לִי, אֵין לִי, הִנֵּה, אֲנִי, גָּדוֹל/גְּדוֹלָה, קָטָן/קְטַנָּה, יָפֶה/יָפָה, וְ;
- фразы разные по смыслу, понятные ребёнку: «Это собака», «У меня есть кошка», «Большой слон»;
- he — фраза с полными огласовками, слова через пробел, без точки в конце; translit — чтение русскими буквами с ударением; ru — перевод; emoji — один-два эмодзи-подсказки.

ПЕРЕД ОТВЕТОМ ПРОВЕРЬ КАЖДУЮ ФРАЗУ:
- род согласован: זֶה + слово мужского рода, זֹאת + слово женского рода; прилагательное в том же роде (חָתוּל קָטָן, פָּרָה גְּדוֹלָה);
- огласовки совпадают с чтением; בּ = «б», ב = «в», כּ = «к», כ/ך = «х», פּ = «п», פ/ף = «ф»; только русские буквы в translit;
- слова урока написаны так же, как в списке.`
}

export function kidsLessonPrompt(topic: string, count = 10) {
  return `Ты методист по ивриту для маленьких детей 6–8 лет, родной язык — русский. Подбери слова для игрового урока на тему «${topic}».

Нужно ровно ${count} слов:
- самые простые и частотные слова, которые ребёнок знает на русском и легко узнаёт на картинке;
- каждое слово можно однозначно нарисовать ОДНИМ эмодзи (emoji — один символ эмодзи, без текста); у всех слов разные эмодзи;
- существительные в единственном числе без артикля (для цветов и чисел — само слово);
- he — слово на иврите с полными огласовками; translit — чтение русскими буквами с ударением (знак ́ над ударной гласной: «ке́лев»); ru — слово на русском с маленькой буквы.

title — короткое весёлое название урока на русском (1–3 слова), emoji — один эмодзи для всего урока.

ПЕРЕД ОТВЕТОМ ПРОВЕРЬ КАЖДОЕ СЛОВО:
- огласовки совпадают с чтением: בּ = «б», ב = «в», כּ = «к», כ/ך = «х», פּ = «п», פ/ף = «ф»; ה = «х»; только русские буквы в translit;
- ударение на правильном слоге (כֶּלֶב — ке́лев, חָתוּל — хату́ль, תַּפּוּחַ — тапу́ах);
- эмодзи изображает именно это слово, а не похожее.`
}

/** Starter lessons the teacher can edit or hide */
export const STARTER_KIDS_TOPICS = [
  "Животные", "Фрукты", "Цвета", "Моя семья", "Числа от 1 до 5", "Игрушки", "Еда", "Транспорт",
]
