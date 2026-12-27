// Four kinds of play lessons for children, each with its own way to play: a tale, a detective case, a role game in a shop,
// and a board race for two. A lesson is data only; the players are in components/kids/play.
import type { KidsWord } from "@/lib/kids"
import { talkAudioKey } from "@/lib/talk"

export interface Say { he: string; translit: string; ru: string }
/** heF — said by a girl or to a girl; empty when it is the same */
export interface SayBoth extends Say { heF: string; translitF: string }

export const PLAY_ARTS = ["zoo", "park", "home", "market", "shop", "cafe", "friends", "holiday", "birthday", "school"] as const
export type PlayArt = (typeof PLAY_ARTS)[number]

/* ---------- A tale (6–8): who is behind the door, who comes in, what happens in the end ---------- */

export interface StoryPage {
  /** The teller, in Russian */
  ru: string
  art: PlayArt
  /** Hebrew words of the characters already on the scene */
  here: string[]
  lines: Array<Say & { who: string }>
  /** guess — by the Hebrew line, who it is (then joins the scene); say — the child says the last line aloud */
  task: { kind: "none" | "say" } | { kind: "guess"; answer: string }
  shake?: boolean
}
export interface StoryPlay { kind: "story"; title: string; hero: string; words: KidsWord[]; pages: StoryPage[] }

/* ---------- A case (9–12): ask, understand the answer, cross out those who don't fit ---------- */

export interface Suspect { name: string; emoji: string; /** Hebrew words of what this one has */ traits: string[] }
export interface Clue {
  place: string
  art: PlayArt
  witness: string
  /** What to find out, in Russian */
  ask: string
  questions: Array<Say & { correct: boolean }>
  answer: Say
  trait: string
  has: boolean
}
export interface CasePlay {
  kind: "case"; title: string; story: string; words: KidsWord[]; suspects: Suspect[]; clues: Clue[]
  ending: { ru: string; line: Say }
}

export const fits = (s: Suspect, c: Pick<Clue, "trait" | "has">) => s.traits.includes(c.trait) === c.has

/** Every clue rules somebody out and exactly one is left; the texts are written by a model, so this is checked */
export function caseProblem(c: CasePlay): string | null {
  let left = c.suspects
  for (const [i, clue] of c.clues.entries()) {
    const next = left.filter((s) => fits(s, clue))
    if (next.length === left.length) return `Улика ${i + 1} никого не исключает`
    if (clue.questions.filter((q) => q.correct).length !== 1) return `В улике ${i + 1} должен быть один верный вопрос`
    left = next
  }
  return left.length === 1 ? null : `Остаётся подозреваемых: ${left.length}`
}
export const culprit = (c: CasePlay) => c.suspects.find((s) => c.clues.every((clue) => fits(s, clue))) ?? c.suspects[0]

/* ---------- A shop (7–12): the child sells, then buys ---------- */

export interface Customer { name: string; emoji: string; line: Say; order: string[]; thanks: Say; replies: Array<Say & { correct: boolean }> }
export interface ShopPlay {
  kind: "shop"; title: string; place: string; art: PlayArt; goods: KidsWord[]; customers: Customer[]
  /** How the child asks when buying, ending before the name of the thing */
  want: SayBoth
  phrases: SayBoth[]
  /** Shopping lists of the second half */
  lists: string[][]
}

/* ---------- A race for two (any age): dice, squares, a partner who listens ---------- */

export interface RacePlay {
  kind: "race"; title: string; words: KidsWord[]
  questions: Array<SayBoth & { emoji: string }>
  actions: Array<Say & { emoji: string }>
}
export type RaceSquare = "start" | "word" | "question" | "action" | "wind" | "finish"
export const RACE_LEN = 24
export function raceSquare(i: number): RaceSquare {
  if (i <= 0) return "start"
  if (i >= RACE_LEN - 1) return "finish"
  if (i % 7 === 5) return "wind"
  return (["word", "question", "word", "action"] as const)[i % 4]
}

export type KidsPlayLesson = StoryPlay | CasePlay | ShopPlay | RacePlay

/** Every phrase with a listen button, once each */
export function playSpoken(p: KidsPlayLesson): string[] {
  const both = (x: SayBoth) => [x.he, x.heF]
  const all =
    p.kind === "story" ? [...p.words.map((w) => w.he), ...p.pages.flatMap((g) => g.lines.map((l) => l.he))]
    : p.kind === "case" ? [...p.words.map((w) => w.he), ...p.clues.map((c) => c.answer.he), p.ending.line.he]
    : p.kind === "shop" ? [...p.customers.flatMap((c) => [c.line.he, c.thanks.he]), ...both(p.want), ...p.phrases.flatMap(both)]
    : [...p.words.map((w) => w.he), ...p.questions.flatMap(both), ...p.actions.map((a) => a.he)]
  return [...new Set(all.map((x) => x.trim()).filter(Boolean))]
}

/* ---------- In the database: KidsLesson.play ---------- */

export const PLAY_AGES = ["young", "older", "teen"] as const
export type PlayAge = (typeof PLAY_AGES)[number]
export const PLAY_NAMES: Record<KidsPlayLesson["kind"], string> = { story: "Сказка", case: "Детектив", shop: "Ролевая игра", race: "Игра на двоих" }

export interface PlayData {
  /** Whose cabinet shows it: 6–8 not reading, 6–8 reading, 9–12 */
  ages: PlayAge[]
  /** Recordings by talkAudioKey: a corrected phrase has none until it is voiced again */
  audio: Record<string, string>
  play: KidsPlayLesson
}
export const asPlayAge = (v: string | null | undefined): PlayAge => PLAY_AGES.find((a) => a === v) ?? "young"

export function playOf(raw: unknown): PlayData | null {
  const r = raw as Partial<PlayData> | null
  if (!r || typeof r !== "object" || !r.play || !(r.play.kind in PLAY_NAMES)) return null
  return { ages: PLAY_AGES.filter((a) => r.ages?.includes(a)), audio: r.audio ?? {}, play: r.play }
}
export const playWords = (p: KidsPlayLesson) => (p.kind === "shop" ? p.goods : p.words)
export const playUnvoiced = (d: PlayData) => playSpoken(d.play).filter((x) => !d.audio[talkAudioKey(x)])

/* ---------- Correcting the texts: the plot and the logic stay, only words change ---------- */

export type PlayField = "he" | "translit" | "ru" | "heF" | "translitF" | "text"
export interface PlayRow { label: string; path: string; fields: PlayField[] }
export interface PlaySection { title: string; rows: PlayRow[] }

const SAY: PlayField[] = ["he", "translit", "ru"]
const BOTH: PlayField[] = ["he", "translit", "heF", "translitF", "ru"]
const row = (label: string, path: string, fields: PlayField[] = SAY): PlayRow => ({ label, path, fields })
const text = (label: string, path: string) => row(label, path, ["text"])
const each = (n: unknown[], label: (i: number) => string, path: string, fields?: PlayField[]) => n.map((_, i) => row(label(i), `${path}.${i}`, fields))

export function playSections(p: KidsPlayLesson): PlaySection[] {
  const words = (title: string, key: "words" | "goods") => ({ title, rows: playWords(p).map((w, i) => row(w.emoji, `${key}.${i}`)) })
  if (p.kind === "story") return [
    words("Герои", "words"),
    ...p.pages.map((g, i) => ({ title: `Страница ${i + 1}`, rows: [text("Рассказчик", `pages.${i}.ru`), ...g.lines.map((l, k) => row(l.who, `pages.${i}.lines.${k}`))] })),
  ]
  if (p.kind === "case") return [
    { title: "Начало", rows: [text("Что случилось", "story")] },
    words("Что есть у подозреваемых", "words"),
    ...p.clues.map((c, i) => ({ title: `Улика ${i + 1}: ${c.place}`, rows: [
      text("Задание", `clues.${i}.ask`), ...each(c.questions, (k) => (c.questions[k].correct ? "Верный вопрос" : "Неверный вопрос"), `clues.${i}.questions`), row("Ответ свидетеля", `clues.${i}.answer`),
    ] })),
    { title: "Развязка", rows: [text("Рассказчик", "ending.ru"), row("Что говорит виновник", "ending.line")] },
  ]
  if (p.kind === "shop") return [
    words("Товары", "goods"),
    ...p.customers.map((c, i) => ({ title: `Покупатель ${i + 1}`, rows: [
      text("Кто это", `customers.${i}.name`), row("Просьба", `customers.${i}.line`), row("Спасибо", `customers.${i}.thanks`), ...each(c.replies, (k) => (c.replies[k].correct ? "Верный ответ" : "Неверный ответ"), `customers.${i}.replies`),
    ] })),
    { title: "Когда ребёнок покупает", rows: [row("Начало просьбы", "want", BOTH), ...each(p.phrases, (i) => `Фраза ${i + 1}`, "phrases", BOTH)] },
  ]
  return [
    words("Слова", "words"),
    { title: "Вопросы", rows: each(p.questions, (i) => p.questions[i].emoji, "questions", BOTH) },
    { title: "Движения", rows: each(p.actions, (i) => p.actions[i].emoji, "actions") },
  ]
}

type Tree = { [k: string]: Tree | string }
/** Where a field lives: a plain text is the path itself */
export const fieldPath = (r: PlayRow, f: PlayField) => (f === "text" ? r.path : `${r.path}.${f}`)
export function playText(p: KidsPlayLesson, path: string): string {
  const v = path.split(".").reduce<Tree | string | undefined>((o, k) => (typeof o === "object" ? o[k] : undefined), p as unknown as Tree)
  return typeof v === "string" ? v : ""
}

/** Puts the corrected texts in; a word renamed in the list is renamed wherever the game refers to it */
export function editPlay(p: KidsPlayLesson, edits: Record<string, string>): KidsPlayLesson {
  const next = structuredClone(p)
  const known = new Set(playSections(p).flatMap((s) => s.rows.flatMap((r) => r.fields.map((f) => fieldPath(r, f)))))
  for (const [path, value] of Object.entries(edits)) {
    if (!known.has(path)) continue
    const keys = path.split("."), last = keys.pop()!
    const at = keys.reduce<Tree>((o, k) => o[k] as Tree, next as unknown as Tree)
    at[last] = value
  }
  const before = playWords(p), after = playWords(next)
  const now = (he: string) => after[before.findIndex((w) => w.he === he)]?.he ?? he
  if (next.kind === "story") for (const g of next.pages) { g.here = g.here.map(now); if (g.task.kind === "guess") g.task.answer = now(g.task.answer) }
  if (next.kind === "case") { for (const s of next.suspects) s.traits = s.traits.map(now); for (const c of next.clues) c.trait = now(c.trait) }
  if (next.kind === "shop") { for (const c of next.customers) c.order = c.order.map(now); next.lists = next.lists.map((l) => l.map(now)) }
  return next
}

/** What would stop the game from being played to the end */
export function playProblem(p: KidsPlayLesson): string | null {
  const words = playWords(p).map((w) => w.he)
  if (new Set(words).size !== words.length) return "Два слова в списке одинаковые"
  for (const s of playSections(p)) for (const r of s.rows) for (const f of r.fields)
    if (f !== "heF" && f !== "translitF" && f !== "translit" && !playText(p, fieldPath(r, f)).trim()) return `Пустое поле: «${s.title}», ${r.label}`
  if (p.kind === "case") return caseProblem(p)
  if (p.kind === "shop") { const bad = p.customers.find((c) => c.replies.filter((r) => r.correct).length !== 1); if (bad) return `У покупателя «${bad.name}» должен быть один верный ответ` }
  return null
}
