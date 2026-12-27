// A conversation lesson: listen and repeat, questions and answers, scenes by roles, a spoken answer at home.
// It is kept in the lesson's metadata (talk), its plan in metadata.talkPlan; the words are the lesson's flashcards.
// The lesson's ordinary content is a plain text copy made from it (talkToDoc), so the rest of the site can read it.

/** Hebrew changes with who speaks or is spoken to: heF is the woman's form, empty when it is the same */
export interface TalkPhrase { he: string; heF: string; ru: string }
export interface TalkQuestion extends TalkPhrase {
  /** What to talk about, in Russian */
  hint: string
  answer: string
  answerF: string
  answerRu: string
}
export interface TalkLine { role: "a" | "b"; he: string; ru: string }
/** Role a is a woman, role b a man: the student takes either */
export interface TalkScene { title: string; place: string; roleA: string; roleB: string; lines: TalkLine[] }
export interface TalkText {
  goal: string
  phrases: TalkPhrase[]
  grammar: { title: string; text: string; examples: TalkPhrase[] }
  questions: TalkQuestion[]
  scenes: TalkScene[]
  home: TalkQuestion[]
}
export interface Talk extends TalkText {
  /** Recordings by talkAudioKey: a corrected phrase has no recording until it is voiced again */
  audio: Record<string, string>
}
export interface TalkPlan { topic: string; grammar: string }

export type TalkVoice = "nova" | "onyx"
export const lineVoice = (role: TalkLine["role"]): TalkVoice => (role === "b" ? "onyx" : "nova")
export const talkAudioKey = (text: string, voice: TalkVoice = "nova") => `${voice}|${text.trim()}`

/** The form for this student */
export const forWho = (he: string, heF: string, woman: boolean) => (woman && heF ? heF : he)

/** Russian changes with who speaks too: «я устал/устала» is written with a slash, man's word first */
export const ruFor = (text: string, woman: boolean) => text.replace(/([а-яё]+)\/([а-яё]+)/gi, (_, m: string, f: string) => (woman ? f : m))

type Meta = { talk?: Talk; talkPlan?: TalkPlan } | null

export function talkOf(metadata: unknown): Talk | null {
  const t = (metadata as Meta)?.talk
  return t && Array.isArray(t.phrases) ? { ...t, audio: t.audio ?? {} } : null
}

export function talkPlanOf(metadata: unknown): TalkPlan | null {
  return (metadata as Meta)?.talkPlan ?? null
}

/** Every phrase of the lesson that has a voice, once each */
export function talkSpoken(t: TalkText, words: string[]): Array<{ text: string; voice: TalkVoice }> {
  const pair = (p: { he: string; heF: string }) => [p.he, p.heF]
  const nova = [
    ...words,
    ...[...t.phrases, ...t.grammar.examples].flatMap(pair),
    ...[...t.questions, ...t.home].flatMap((q) => [q.he, q.heF, q.answer, q.answerF]),
  ].map((text) => ({ text, voice: "nova" as TalkVoice }))
  const scenes = t.scenes.flatMap((s) => s.lines.map((l) => ({ text: l.he, voice: lineVoice(l.role) })))
  const seen = new Map<string, { text: string; voice: TalkVoice }>()
  for (const x of [...nova, ...scenes]) if (x.text.trim()) seen.set(talkAudioKey(x.text, x.voice), { ...x, text: x.text.trim() })
  return [...seen.values()]
}

export const talkUnvoiced = (t: Talk, words: string[]) => talkSpoken(t, words).filter((x) => !t.audio[talkAudioKey(x.text, x.voice)])

/** The lesson as an ordinary text */
export function talkToDoc(t: TalkText) {
  const text = (s: string) => [{ type: "text", text: s }]
  const h = (s: string) => ({ type: "heading", attrs: { level: 2 }, content: text(s) })
  const p = (s: string) => ({ type: "paragraph", content: text(s) })
  const pair = (x: { he: string; ru: string }) => p(`${x.he} — ${x.ru}`)
  const blocks = [
    ...(t.goal ? [p(t.goal)] : []),
    h("Слушай и повторяй"), ...t.phrases.map(pair),
    h(t.grammar.title || "Как это сказать"), ...(t.grammar.text ? [p(t.grammar.text)] : []), ...t.grammar.examples.map(pair),
    h("Вопросы и ответы"), ...t.questions.map(pair),
    ...t.scenes.flatMap((s) => [h(s.title || "Сценка"), ...(s.place ? [p(s.place)] : []), ...s.lines.map((l) => p(`${l.role === "a" ? s.roleA : s.roleB}: ${l.he} — ${l.ru}`))]),
    h("Ответ голосом дома"), ...t.home.map(pair),
  ]
  return { type: "doc", content: blocks }
}

/** A spoken answer of the student at home, as recognised text */
export interface TalkAnswer { question: string; heard: string; at: string }

export function talkAnswersOf(data: unknown): TalkAnswer[] {
  const a = (data as { talkAnswers?: TalkAnswer[] } | null)?.talkAnswers
  return Array.isArray(a) ? a : []
}
