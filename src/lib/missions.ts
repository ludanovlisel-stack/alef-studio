// "Missions" for children of 9–12: a chapter of a story about Noam and Maya travelling in Israel.
// One mission = comic → training → dialog → rule of the day → reading by roles → timed challenge.
import { shuffle } from "@/lib/shuffle"
import { cyrillicTranslit } from "@/lib/reading"
import { normalizeKidsWords, type KidsWord } from "@/lib/kids"
import { playOf, type PlayData } from "@/lib/kids-play"

export interface MissionLine { speaker: string; he: string; translit: string; ru: string }
export interface MissionPhrase { he: string; translit: string; ru: string }
export interface MissionGap { he: string; answer: string; options: string[]; ru: string }
export interface MissionReply { he: string; ru: string; correct: boolean }
export interface MissionTurn extends MissionLine { replies: MissionReply[] }
export interface MissionRuleTask { question: string; options: string[]; answer: string }
export interface MissionRule { title: string; explanation: string; examples: Array<{ he: string; ru: string }>; tasks: MissionRuleTask[] }

export interface MissionContent {
  /** One sentence in Russian that sets the scene */
  scene: string
  comic: MissionLine[]
  words: KidsWord[]
  phrases: MissionPhrase[]
  gaps: MissionGap[]
  dialog: MissionTurn[]
  rule: MissionRule
}

export interface MissionData {
  id: string
  title: string
  place: string | null
  emoji: string
  topic: string | null
  sortOrder: number
  isActive: boolean
  content: MissionContent
  /** A game of its own, kept in content.play: it is shown instead of the six stages */
  play: PlayData | null
}

/* ---------- Cleaning stored or generated content ---------- */

const s = (v: unknown) => String(v ?? "").trim()
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {})

export const BLANK = "___"

export function normalizeMission(raw: unknown): MissionContent {
  const c = obj(raw)
  const line = (x: unknown): MissionLine => {
    const o = obj(x)
    return { speaker: s(o.speaker) || "Ноам", he: s(o.he), translit: cyrillicTranslit(s(o.translit)), ru: s(o.ru) }
  }
  const r = obj(c.rule)
  return {
    scene: s(c.scene),
    comic: arr(c.comic).map(line).filter((l) => l.he),
    words: normalizeKidsWords(c.words),
    phrases: arr(c.phrases).map(obj).map((p) => ({ he: s(p.he).replace(/[.!?]+$/u, ""), translit: cyrillicTranslit(s(p.translit)), ru: s(p.ru) }))
      .filter((p) => p.he.split(/\s+/).length >= 2),
    gaps: arr(c.gaps).map(obj).map((g) => ({ he: s(g.he), answer: s(g.answer), options: arr(g.options).map(s).filter(Boolean), ru: s(g.ru) }))
      .filter((g) => g.he.includes(BLANK) && g.options.includes(g.answer)),
    dialog: arr(c.dialog).map((x) => {
      const o = obj(x)
      const replies = arr(o.replies).map(obj).map((rp) => ({ he: s(rp.he), ru: s(rp.ru), correct: rp.correct === true }))
        .filter((rp) => rp.he)
      return { ...line(x), replies }
    }).filter((t) => t.he && t.replies.filter((rp) => rp.correct).length === 1 && t.replies.length >= 2),
    rule: {
      title: s(r.title),
      explanation: s(r.explanation),
      examples: arr(r.examples).map(obj).map((e) => ({ he: s(e.he), ru: s(e.ru) })).filter((e) => e.he),
      tasks: arr(r.tasks).map(obj).map((t) => ({ question: s(t.question), options: arr(t.options).map(s).filter(Boolean), answer: s(t.answer) }))
        .filter((t) => t.question && t.options.includes(t.answer)),
    },
  }
}

export const missionPlayOf = (raw: unknown) => playOf(obj(raw).play)

export function emptyMission(): MissionContent {
  return { scene: "", comic: [], words: [], phrases: [], gaps: [], dialog: [], rule: { title: "", explanation: "", examples: [], tasks: [] } }
}

/* ---------- Characters ---------- */

const AVATARS: Array<[RegExp, string]> = [
  [/ноам/i, "👦"], [/майя|мая/i, "👧"], [/бабушк|савта/i, "👵"], [/дедушк|саба/i, "👴"],
  [/мам/i, "👩"], [/пап/i, "👨"], [/учител/i, "🧑‍🏫"], [/продав|кассир/i, "🧑‍💼"],
  [/водител|таксист/i, "🚕"], [/пилот|стюард/i, "🧑‍✈️"], [/врач|доктор/i, "🧑‍⚕️"], [/повар/i, "🧑‍🍳"],
]
export function avatarFor(speaker: string) {
  return AVATARS.find(([re]) => re.test(speaker))?.[1] ?? "🙂"
}

/* ---------- Training ---------- */

export type MissionTask =
  | { kind: "words"; words: KidsWord[] }
  | { kind: "match"; pairs: Array<{ he: string; ru: string }> }
  /** Picture and translation: choose the Hebrew word */
  | { kind: "pick-he"; word: KidsWord; options: KidsWord[] }
  | { kind: "spell"; word: KidsWord; tiles: string[] }
  | { kind: "gap"; gap: MissionGap }
  | { kind: "phrase"; phrase: MissionPhrase }

// Vowel points and cantillation marks; letters stay
const NIKUD = /[֑-ׇ]/g
const HEBREW_LETTERS = "אבגדהוזחטיכלמנסעפצקרשת".split("")

/** The letters of a word without vowel marks, plus two extra letters so the child really has to spell */
function spellTiles(word: KidsWord): string[] | null {
  const letters = word.he.replace(NIKUD, "").replace(/[^א-ת]/g, "").split("")
  if (letters.length < 2 || letters.length > 7) return null
  const extra = shuffle(HEBREW_LETTERS.filter((l) => !letters.includes(l))).slice(0, 2)
  return shuffle([...letters, ...extra])
}

export function spellAnswer(word: KidsWord) {
  return word.he.replace(NIKUD, "").replace(/[^א-ת]/g, "")
}

function withOthers(word: KidsWord, words: KidsWord[], n: number) {
  return shuffle([word, ...shuffle(words.filter((w) => w.he !== word.he)).slice(0, n)])
}

/** About 18 training screens: vocabulary, pairs, choosing words, spelling, gaps and phrases */
export function buildMissionTraining(c: MissionContent): MissionTask[] {
  const w = c.words
  const tasks: MissionTask[] = []
  if (w.length) tasks.push({ kind: "words", words: w })
  if (w.length >= 3) tasks.push({ kind: "match", pairs: shuffle(w).slice(0, 5).map((x) => ({ he: x.he, ru: x.ru })) })
  for (const x of shuffle(w).slice(0, 3)) if (w.length >= 4) tasks.push({ kind: "pick-he", word: x, options: withOthers(x, w, 3) })
  for (const x of shuffle(w)) {
    if (tasks.filter((t) => t.kind === "spell").length >= 3) break
    const tiles = spellTiles(x)
    if (tiles) tasks.push({ kind: "spell", word: x, tiles })
  }
  for (const g of shuffle(c.gaps)) tasks.push({ kind: "gap", gap: { ...g, options: shuffle(g.options) } })
  for (const p of shuffle(c.phrases)) tasks.push({ kind: "phrase", phrase: p })
  if (w.length >= 6) tasks.push({ kind: "match", pairs: shuffle(w).slice(0, 5).map((x) => ({ he: x.he, ru: x.ru })) })
  return tasks
}

/** Questions for the 60-second challenge: words and phrases, Hebrew → Russian with four choices */
export function buildChallenge(c: MissionContent) {
  const items = [...c.words.map((x) => ({ he: x.he, ru: x.ru })), ...c.phrases.map((p) => ({ he: p.he, ru: p.ru }))]
  const ru = items.map((i) => i.ru)
  return shuffle([...items, ...items]).map((i) => ({
    he: i.he,
    answer: i.ru,
    options: shuffle([i.ru, ...shuffle(ru.filter((x) => x !== i.ru)).slice(0, 3)]),
  }))
}

/* ---------- Experience points and levels ---------- */

export const XP = { first: 10, retry: 4, dialog: 15, line: 2, challenge: 5 }

const LEVELS: Array<[number, string]> = [
  [0, "Новичок"], [150, "Путешественник"], [400, "Исследователь"], [800, "Знаток"], [1300, "Эксперт"], [2000, "Мастер иврита"],
]

export function levelFor(xp: number) {
  let i = 0
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1][0]) i++
  const next = LEVELS[i + 1]
  return { level: i + 1, name: LEVELS[i][1], from: LEVELS[i][0], to: next?.[0] ?? null }
}

/* ---------- AI ---------- */

const str = { type: "string" } as const
const lineSchema = {
  type: "object", additionalProperties: false, required: ["speaker", "he", "translit", "ru"],
  properties: { speaker: str, he: str, translit: str, ru: str },
}
export const MISSION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "emoji", "scene", "comic", "words", "phrases", "gaps", "dialog", "rule"],
  properties: {
    title: str,
    emoji: str,
    scene: str,
    comic: { type: "array", items: lineSchema },
    words: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["he", "translit", "ru", "emoji"],
        properties: { he: str, translit: str, ru: str, emoji: str },
      },
    },
    phrases: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["he", "translit", "ru"], properties: { he: str, translit: str, ru: str } },
    },
    gaps: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["he", "answer", "options", "ru"],
        properties: { he: str, answer: str, options: { type: "array", items: str }, ru: str },
      },
    },
    dialog: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["speaker", "he", "translit", "ru", "replies"],
        properties: {
          speaker: str, he: str, translit: str, ru: str,
          replies: {
            type: "array",
            items: {
              type: "object", additionalProperties: false, required: ["he", "ru", "correct"],
              properties: { he: str, ru: str, correct: { type: "boolean" } },
            },
          },
        },
      },
    },
    rule: {
      type: "object", additionalProperties: false, required: ["title", "explanation", "examples", "tasks"],
      properties: {
        title: str,
        explanation: str,
        examples: { type: "array", items: { type: "object", additionalProperties: false, required: ["he", "ru"], properties: { he: str, ru: str } } },
        tasks: {
          type: "array",
          items: {
            type: "object", additionalProperties: false, required: ["question", "options", "answer"],
            properties: { question: str, options: { type: "array", items: str }, answer: str },
          },
        },
      },
    },
  },
}

export function missionPrompt(opts: { place: string; topic: string; rule: string }) {
  return `Ты методист по ивриту для детей 9–12 лет, родной язык — русский, уровень — начинающие (знают буквы и огласовки, читают медленно).
Сделай одну «миссию» для истории «Путешествие по Израилю». Герои — сверстники: Ноам (мальчик) и Майя (девочка); могут быть другие персонажи (продавец, водитель, бабушка и т. п.).
Место: «${opts.place}». Тема слов: «${opts.topic}». Правило дня: «${opts.rule}».

Тон — живой и дружеский, как в хорошей детской книге для школьников, без сюсюканья.

Заполни:
- title — название миссии на русском (2–4 слова), emoji — один эмодзи места, scene — 1 предложение на русском: что происходит.
- comic — 6 реплик комикса (speaker — имя по-русски, he — реплика на иврите 3–7 слов с полными огласовками, translit — чтение русскими буквами с ударением, ru — перевод). В репликах используются слова миссии.
- words — 8 слов миссии (he с огласовками, translit, ru, emoji — один эмодзи, у всех разные).
- phrases — 4 фразы из комикса или по его мотивам, 3–5 слов, слова через пробел, без точки в конце.
- gaps — 4 предложения с пропуском: в he вместо одного слова стоит ___ (три подчёркивания), answer — пропущенное слово, options — 3 варианта (answer среди них), ru — перевод всего предложения.
- dialog — 4 хода разговора: персонаж говорит (speaker, he, translit, ru), replies — 3 ответа ученика на иврите с переводом, ровно один correct: true (подходит по смыслу и грамматике), остальные явно не подходят по смыслу.
- rule — title (коротко, например «זֶה и זֹאת»), explanation — 2 коротких предложения на русском, examples — 3 примера из миссии, tasks — 5 заданий: question на русском (можно со словом на иврите), options — 3 варианта, answer — один из них.

ПЕРЕД ОТВЕТОМ ПРОВЕРЬ КАЖДУЮ ФРАЗУ НА ИВРИТЕ:
- род говорящего: Ноам говорит о себе в мужском роде (אֲנִי רוֹצֶה, אֲנִי שָׂמֵחַ), Майя — в женском (אֲנִי רוֹצָה, אֲנִי שְׂמֵחָה); обращение к Ноаму — אַתָּה, к Майе — אַתְּ;
- род и число согласованы: זֶה + м.р., זֹאת + ж.р., прилагательное после существительного в том же роде и числе, числительные согласованы с родом;
- полные огласовки; чтение в translit совпадает с огласовками (בּ = «б», ב = «в», כּ = «к», כ/ך = «х», פּ = «п», פ/ף = «ф», ה = «х»), только русские буквы;
- в gaps ровно одно ___ и answer подставляется туда без изменений;
- не используй слово «ивритский».`
}

/** Six starter missions: the trip from the airport to grandma's house */
export const STARTER_MISSIONS: Array<{ place: string; topic: string; rule: string }> = [
  { place: "Аэропорт", topic: "знакомство: привет, как тебя зовут, откуда ты, чемодан, паспорт, самолёт", rule: "זֶה и זֹאת (этот/эта)" },
  { place: "Такси", topic: "дорога: машина, улица, дом, направо, налево, быстро", rule: "אֲנִי / אַתָּה / אַתְּ и глагол в настоящем времени (я хочу, ты хочешь)" },
  { place: "Рынок", topic: "фрукты и овощи, сколько стоит, числа до 10, шекель", rule: "множественное число: ים- и וֹת-" },
  { place: "Пляж", topic: "море, солнце, песок, жарко, плавать, мороженое, цвета", rule: "прилагательное после существительного (כֶּלֶב גָּדוֹל, יָם כָּחֹל)" },
  { place: "Школа", topic: "класс, учитель, тетрадь, ручка, книга, урок, друг", rule: "יֵשׁ / אֵין (есть / нет)" },
  { place: "Дом бабушки", topic: "семья и комнаты: бабушка, дедушка, кухня, комната, кровать, обед", rule: "принадлежность: שֶׁלִּי, שֶׁלְּךָ, שֶׁלָּךְ (мой, твой)" },
]
