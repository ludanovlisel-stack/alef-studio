import { db } from "@/server/db"
import { openaiJson } from "@/lib/openai"
import { talkAudioKey, talkOf, talkPlanOf, talkToDoc, talkUnvoiced, type TalkAnswer, type TalkPlan, type TalkText, talkAnswersOf } from "@/lib/talk"
import { createTts, MAX_TTS_CHARS, storedTts } from "@/server/services/tts"

// Conversation lessons: written by ChatGPT (one paid request a lesson), corrected by the teacher, voiced phrase by phrase.

export interface TalkWord { he: string; ru: string }

export function talkPrompt(o: { title: string; plan: TalkPlan; before: string[]; wish: string }) {
  return `Ты опытный преподаватель разговорного иврита для русскоязычных взрослых. Напиши урок РАЗГОВОРА, а не чтения: ученик слушает, повторяет, отвечает на вопросы и разыгрывает сценки. Он должен справиться с уроком на слух, почти не читая.

Урок: «${o.title}». Уровень Алеф+: ученик знает простые слова и настоящее время, говорит короткими фразами.
Тема: ${o.plan.topic}.
Грамматика только одна и только нужная для этого разговора: ${o.plan.grammar}.${o.before.length ? `\nУроки курса до этого: ${o.before.join("; ")}. Их слова можно использовать снова, но сценки и вопросы придумай другие.` : ""}

Состав:
- goal: одна фраза на «вы»: что ученик сможет сказать после урока.
- words: 8 самых нужных слов или коротких сочетаний темы.
- phrases: 8 готовых фраз, которые люди правда говорят в такой ситуации, 2–7 слов, от коротких к длинным.
- grammar: title — простыми словами, без терминов («Как сказать, что…»); text — 1–2 коротких предложения без списка примеров; examples — 4 коротких примера, похожих на фразы урока.
- questions: 6 вопросов к ученику о его жизни или по ситуации, на них отвечают фразой, а не «да/нет». Только такие, какие один человек правда задаст другому; не спрашивай «что вы скажете». hint — по-русски на «вы», о чём сказать; answer — короткий пример ответа.
- scenes: 2 сценки по 6–8 реплик, реплики по очереди. Роль a — женщина, роль b — мужчина; roleA и roleB — кто они, по-русски («Официантка», «Гость»). place — одно предложение по-русски: где и что происходит. Во второй сценке что-то идёт не по плану. Реплики обеих ролей примерно равны по длине.
- home: 3 задания, на которые ученик ответит голосом дома 2–3 фразами: he — вопрос на иврите, hint — что рассказать.

Правила:
- Живой современный израильский иврит, как говорят на самом деле, без книжных слов.
- Весь иврит с полными огласовками (никуд), грамотно.
- he — форма, когда говорит мужчина или обращаются к мужчине; heF — та же фраза от женщины или к женщине. Если форма одинаковая, heF пустая строка. То же для answer и answerF. В сценках формы сразу по ролям.
- ru — естественный русский перевод, не дословный, на «вы» или «ты» по ситуации. Если русское слово зависит от того, мужчина говорит или женщина, пиши обе формы через черту без пробелов, мужскую первой: «я устал/устала», «ты был/была». В сценках формы сразу по ролям.
- Ни одной реплики длиннее 10 слов.${o.wish ? `\n\nПожелание преподавателя: ${o.wish}` : ""}`
}

const str = { type: "string" }
const obj = (properties: Record<string, unknown>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties })
const list = (items: unknown) => ({ type: "array", items })
const phrase = { he: str, heF: str, ru: str }
const question = obj({ ...phrase, hint: str, answer: str, answerF: str, answerRu: str })
const SCHEMA = obj({
  goal: str,
  words: list(obj({ he: str, ru: str })),
  phrases: list(obj(phrase)),
  grammar: obj({ title: str, text: str, examples: list(obj(phrase)) }),
  questions: list(question),
  scenes: list(obj({ title: str, place: str, roleA: str, roleB: str, lines: list(obj({ role: { type: "string", enum: ["a", "b"] }, he: str, ru: str })) })),
  home: list(question),
})

/** Trims every text, drops rows without Hebrew, and a woman's form equal to the man's */
export function cleanTalk(t: TalkText): TalkText {
  const s = (v: string) => String(v ?? "").trim()
  const p = <T extends { he: string; heF: string; ru: string }>(x: T) => ({ ...x, he: s(x.he), heF: s(x.heF) === s(x.he) ? "" : s(x.heF), ru: s(x.ru) })
  const q = (x: TalkText["questions"][number]) => ({ ...p(x), hint: s(x.hint), answer: s(x.answer), answerF: s(x.answerF) === s(x.answer) ? "" : s(x.answerF), answerRu: s(x.answerRu) })
  const has = (x: { he: string }) => !!x.he
  return {
    goal: s(t.goal),
    phrases: t.phrases.map(p).filter(has),
    grammar: { title: s(t.grammar.title), text: s(t.grammar.text), examples: t.grammar.examples.map(p).filter(has) },
    questions: t.questions.map(q).filter(has),
    scenes: t.scenes.map((x) => ({
      title: s(x.title), place: s(x.place), roleA: s(x.roleA) || "Она", roleB: s(x.roleB) || "Он",
      lines: x.lines.map((l) => ({ role: l.role === "b" ? "b" as const : "a" as const, he: s(l.he), ru: s(l.ru) })).filter(has),
    })).filter((x) => x.lines.length),
    home: t.home.map(q).filter(has),
  }
}

/** One paid request: the whole lesson */
export async function writeTalk(o: Parameters<typeof talkPrompt>[0]): Promise<{ talk: TalkText; words: TalkWord[] }> {
  const { text, stopReason } = await openaiJson({ prompt: talkPrompt(o), schema: SCHEMA, maxTokens: 9000, effort: "medium" })
  if (stopReason === "refusal") throw new Error("ChatGPT отказался это писать. Попробуйте переформулировать пожелание.")
  if (stopReason === "max_tokens") throw new Error("Ответ ChatGPT оборвался. Попробуйте ещё раз.")
  const raw = JSON.parse(text) as TalkText & { words: TalkWord[] }
  const talk = cleanTalk(raw)
  const words = raw.words.map((w) => ({ he: w.he.trim(), ru: w.ru.trim() })).filter((w) => w.he && w.ru)
  if (talk.phrases.length < 4 || !talk.questions.length || !talk.scenes.length || !words.length) throw new Error("ChatGPT вернул неполный урок. Попробуйте ещё раз.")
  return { talk, words }
}

const wordText = (f: { wordHe: string; wordHeVowels: string | null }) => f.wordHeVowels || f.wordHe
const noPoints = (s: string) => s.normalize("NFKD").replace(/[\u0591-\u05BD\u05BF-\u05C7]/g, "")

/** Saves the lesson's text. Recordings of phrases that stayed the same are kept */
export async function saveTalkText(lessonId: string, input: TalkText) {
  const lesson = await db.lesson.findUniqueOrThrow({ where: { id: lessonId }, select: { metadata: true } })
  const talk = cleanTalk(input)
  await db.lesson.update({
    where: { id: lessonId },
    data: { content: talkToDoc(talk) as never, metadata: { ...(lesson.metadata as object | null), talk: { ...talk, audio: talkOf(lesson.metadata)?.audio ?? {} } } as never },
  })
}

/** The lesson's words are its flashcards; the old ones are hidden, not deleted */
export async function replaceTalkWords(lessonId: string, level: string, words: TalkWord[]) {
  await db.flashcard.updateMany({ where: { lessonId }, data: { isActive: false } })
  // One by one in time, so the cards keep the order of the lesson
  const at = Date.now()
  await db.flashcard.createMany({
    data: words.map((w, i) => ({ lessonId, level: level as never, wordHe: noPoints(w.he), wordHeVowels: w.he, translationRu: w.ru, tags: ["разговор"], createdAt: new Date(at + i) })),
  })
}

/** What the prompt needs to know about the lesson and the ones before it in its course */
export async function talkRequest(lessonId: string, wish: string) {
  const lesson = await db.lesson.findUniqueOrThrow({
    where: { id: lessonId },
    select: { titleRu: true, level: true, metadata: true, coursePositions: { take: 1, select: { courseId: true, position: true } } },
  })
  const plan = talkPlanOf(lesson.metadata) ?? { topic: lesson.titleRu, grammar: "то, что нужно для этой темы" }
  const at = lesson.coursePositions[0]
  const before = at
    ? (await db.lessonCoursePosition.findMany({ where: { courseId: at.courseId, position: { lt: at.position } }, orderBy: { position: "asc" }, select: { lesson: { select: { titleRu: true } } } })).map((p) => p.lesson.titleRu)
    : []
  return { level: lesson.level as string, title: lesson.titleRu, plan, before, wish }
}

/** Voices up to `batch` phrases that have no recording yet; the rest are left for the next call */
export async function voiceTalkBatch(lessonId: string, batch: number): Promise<{ done: number; left: number }> {
  const lesson = await db.lesson.findUniqueOrThrow({
    where: { id: lessonId },
    select: { metadata: true, flashcards: { where: { isActive: true }, select: { wordHe: true, wordHeVowels: true } } },
  })
  const talk = talkOf(lesson.metadata)
  if (!talk) return { done: 0, left: 0 }
  const waiting = talkUnvoiced(talk, lesson.flashcards.map(wordText)).filter((x) => x.text.length <= MAX_TTS_CHARS)
  const made = (await Promise.all(waiting.slice(0, batch).map(async (x) => {
    const url = (await storedTts(x.text, x.voice)) ?? (await createTts(x.text, x.voice))
    return url ? ([talkAudioKey(x.text, x.voice), url] as const) : null
  }))).filter((x) => !!x)
  if (made.length) {
    // Read again: the text may have been corrected while the phrases were being voiced
    const now = await db.lesson.findUniqueOrThrow({ where: { id: lessonId }, select: { metadata: true } })
    const fresh = talkOf(now.metadata)
    if (fresh) await db.lesson.update({ where: { id: lessonId }, data: { metadata: { ...(now.metadata as object), talk: { ...fresh, audio: { ...fresh.audio, ...Object.fromEntries(made) } } } as never } })
  }
  return { done: made.length, left: waiting.length - made.length }
}

/** A student's spoken answer, kept with their attempt of the lesson; a new try takes the place of the old one */
export async function saveTalkAnswer(attemptId: string, answer: TalkAnswer) {
  const a = await db.lessonAttempt.findUniqueOrThrow({ where: { id: attemptId }, select: { data: true } })
  const rest = talkAnswersOf(a.data).filter((x) => x.question !== answer.question)
  await db.lessonAttempt.update({ where: { id: attemptId }, data: { data: { ...(a.data as object | null), talkAnswers: [...rest, answer].slice(-20) } as never } })
}

/** Spoken answers of the teacher's own students in this lesson, the latest first */
export async function talkAnswersOfLesson(lessonId: string, teacherUserId: string) {
  const rows = await db.lessonAttempt.findMany({
    where: { isPreview: false, assignment: { lessonId, student: { teacher: { userId: teacherUserId } } } },
    orderBy: { startedAt: "desc" }, take: 60,
    select: { id: true, data: true, assignment: { select: { student: { select: { firstName: true, lastName: true } } } } },
  })
  return rows.flatMap((r) => {
    const answers = talkAnswersOf(r.data)
    const s = r.assignment.student
    return answers.length ? [{ id: r.id, name: [s.firstName, s.lastName].filter(Boolean).join(" "), answers }] : []
  })
}
