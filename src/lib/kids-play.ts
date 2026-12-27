// Four kinds of play lessons for children, each with its own way to play: a tale, a detective case, a role game in a shop,
// and a board race for two. A lesson is data only; the players are in components/kids/play.
import type { KidsWord } from "@/lib/kids"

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
