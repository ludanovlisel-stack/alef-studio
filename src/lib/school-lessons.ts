// Lessons of the Israeli school curriculum: a short explanation in Russian, examples, tasks in the school's style,
// a text with questions and, from grade 4, a writing task. Every task is a choice of answers, so it is checked at once.
import { gradeLetter, type BagrutTrack, BAGRUT_TRACKS } from "@/lib/school-curriculum"

export interface SchoolTask {
  /** The question, in Russian or Hebrew, as at school */
  question: string
  /** A sentence or word in Hebrew the question is about; "" if none */
  he: string
  options: string[]
  answer: string
  /** Why the answer is right, in Russian */
  explain: string
}

export interface SchoolExample {
  he: string
  ru: string
  /** What to notice, in Russian */
  note: string
}

export interface SchoolContent {
  /** The explanation in Russian with the Hebrew terms */
  intro: string
  /** Key points of the rule, one per line */
  points: string[]
  examples: SchoolExample[]
  tasks: SchoolTask[]
  /** A text with questions; empty text — no reading part */
  reading: { title: string; text: string; questions: SchoolTask[] }
  /** A writing task done with the teacher; empty task — none */
  writing: { task: string; tips: string[] }
}

export interface SchoolLessonData {
  id: string
  title: string
  emoji: string
  grade: number
  bagrut: boolean
  track: BagrutTrack | null
  topicId: string | null
  topic: string
  sortOrder: number
  isActive: boolean
  content: SchoolContent
}

export function emptySchoolContent(): SchoolContent {
  return { intro: "", points: [], examples: [], tasks: [], reading: { title: "", text: "", questions: [] }, writing: { task: "", tips: [] } }
}

const s = (v: unknown) => String(v ?? "").trim()
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {})
const arr = (v: unknown) => (Array.isArray(v) ? v : [])

function normalizeTasks(raw: unknown): SchoolTask[] {
  return arr(raw)
    .map(obj)
    .map((t) => {
      const options = [...new Set(arr(t.options).map(s).filter(Boolean))]
      return { question: s(t.question), he: s(t.he), options, answer: s(t.answer), explain: s(t.explain) }
    })
    // A task without its right answer among the options cannot be checked
    .filter((t) => (t.question || t.he) && t.options.length >= 2 && t.options.includes(t.answer))
}

export function normalizeSchoolContent(raw: unknown): SchoolContent {
  const r = obj(raw)
  const reading = obj(r.reading)
  const writing = obj(r.writing)
  return {
    intro: s(r.intro),
    points: arr(r.points).map(s).filter(Boolean),
    examples: arr(r.examples).map(obj).map((e) => ({ he: s(e.he), ru: s(e.ru), note: s(e.note) })).filter((e) => e.he),
    tasks: normalizeTasks(r.tasks),
    reading: { title: s(reading.title), text: s(reading.text), questions: normalizeTasks(reading.questions) },
    writing: { task: s(writing.task), tips: arr(writing.tips).map(s).filter(Boolean) },
  }
}

/** Questions the student answers in the lesson: the tasks, then the questions on the text */
export function allQuestions(c: SchoolContent) {
  return [...c.tasks, ...(c.reading.text ? c.reading.questions : [])]
}

const str = { type: "string" } as const
const strArr = { type: "array", items: str } as const
const task = {
  type: "object",
  additionalProperties: false,
  required: ["question", "he", "options", "answer", "explain"],
  properties: { question: str, he: str, options: strArr, answer: str, explain: str },
}
const example = {
  type: "object",
  additionalProperties: false,
  required: ["he", "ru", "note"],
  properties: { he: str, ru: str, note: str },
}
/** First half of a lesson: the explanation and the tasks */
export const SCHOOL_CORE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "emoji", "intro", "points", "examples", "tasks"],
  properties: { title: str, emoji: str, intro: str, points: strArr, examples: { type: "array", items: example }, tasks: { type: "array", items: task } },
}
/** Second half: the text with questions and the writing task */
export const SCHOOL_TEXT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reading", "writing"],
  properties: {
    reading: {
      type: "object",
      additionalProperties: false,
      required: ["title", "text", "questions"],
      properties: { title: str, text: str, questions: { type: "array", items: task } },
    },
    writing: { type: "object", additionalProperties: false, required: ["task", "tips"], properties: { task: str, tips: strArr } },
  },
}

/** How long the text is and how hard the tasks are, by grade */
function levelFor(grade: number, bagrut: boolean) {
  if (bagrut) return { words: "450–600 слов, как статья в экзамене", nikud: "без огласовок, как в экзамене; огласовки только там, где без них нельзя ответить (формы глагола, שם המספר)", writing: true }
  if (grade <= 2) return { words: "60–100 слов, простые предложения", nikud: "с полными огласовками везде", writing: false }
  if (grade <= 4) return { words: "120–200 слов", nikud: "с огласовками в текстах и примерах", writing: grade === 4 }
  if (grade <= 6) return { words: "200–300 слов", nikud: "без огласовок (כתיב מלא), огласовки только там, где они нужны для задания", writing: true }
  if (grade <= 9) return { words: "300–400 слов", nikud: "без огласовок, огласовки только там, где они нужны для задания", writing: true }
  return { words: "400–550 слов", nikud: "без огласовок, огласовки только там, где они нужны для задания", writing: true }
}

export interface SchoolPromptOpts { grade: number; bagrut: boolean; track: BagrutTrack | null; topic: string; topicHe?: string; wishes?: string }

function promptHead(opts: SchoolPromptOpts) {
  const who = opts.bagrut
    ? `ученик старших классов, готовится к багруту по ивриту (שאלון 281: הבנה והבעה + לשון)${opts.track ? `; в части «לשון» сдаёт ${BAGRUT_TRACKS[opts.track].he}` : ""}`
    : `ученик ${opts.grade} класса (כיתה ${gradeLetter(opts.grade)}) израильской школы`
  const topic = opts.topicHe ? `${opts.topic} (${opts.topicHe})` : opts.topic
  return `Ты опытный учитель עברית / לשון в израильской школе и репетитор. Ученик — ${who}. Он учится в израильской школе на иврите, а дома говорит по-русски, поэтому объяснения пиши по-русски, а все примеры, тексты и задания — на иврите, как в школе.
Тема урока по программе Министерства образования: «${topic}».${opts.wishes ? `\nПожелания преподавателя: ${opts.wishes}` : ""}`
}

const TASK_FORMAT = "question — вопрос (по-русски или на иврите, как в школе: «מהו השורש?», «Найдите подлежащее»), he — предложение или слово на иврите, о котором вопрос (\"\" если не нужно), options — 3–4 варианта, answer — ровно один из options (текст совпадает символ в символ), explain — почему так, 1–2 предложения по-русски"

const CHECKS = `ПЕРЕД ОТВЕТОМ ПРОВЕРЬ:
- каждое правило и термин соответствуют тому, как это учат в израильской школе;
- в каждом задании ровно один правильный ответ, answer дословно есть в options, остальные варианты точно неверны;
- род, число, биньян, время и согласование в каждом предложении на иврите верны;
- в заданиях с пропуском ровно одно ___ и answer подставляется туда без изменений;
- не используй слово «ивритский».`

/** The explanation, examples and 12 tasks */
export function schoolCorePrompt(opts: SchoolPromptOpts) {
  const lvl = levelFor(opts.grade, opts.bagrut)
  return `${promptHead(opts)}

Сделай первую часть урока:
- title — название урока на русском (2–5 слов), emoji — один эмодзи.
- intro — объяснение темы по-русски, 4–8 коротких предложений, школьные термины на иврите в скобках (например: «корень (שורש)»). Понятно ученику этого возраста, без воды.
- points — 3–6 главных правил коротко, по одному в строке (можно с термином на иврите).
- examples — 4–6 примеров на иврите (he), перевод (ru) и на что обратить внимание (note, по-русски).
- tasks — 12 заданий в стиле школьных и экзаменационных: ${TASK_FORMAT}. Задания от простого к сложному, разного вида (найти, выбрать форму, вставить пропуск ___ , определить, исправить ошибку).

Иврит: ${lvl.nikud}.

${CHECKS}`
}

/** The text with questions and the writing task */
export function schoolTextPrompt(opts: SchoolPromptOpts) {
  const lvl = levelFor(opts.grade, opts.bagrut)
  const writing = lvl.writing
    ? "writing — task: письменное задание по-русски (что написать на иврите и сколько примерно слов; для багрута — как в экзамене, например כתיבה ממזגת по двум коротким текстам, которые нужно дать прямо в задании), tips: 2–4 подсказки по-русски."
    : 'writing — task: "" и tips: [] (в этом классе письменного задания нет).'
  return `${promptHead(opts)}

Сделай вторую часть урока:
- reading — текст на иврите на интересную ученику тему, в котором много примеров по теме урока (${lvl.words})${opts.grade <= 1 && !opts.bagrut ? "; для 1 класса — 4–6 очень коротких предложений" : ""}. title — заголовок текста на иврите. questions — 5 вопросов: 2–3 на понимание текста и 2–3 на тему урока по предложениям из текста. Формат вопроса: ${TASK_FORMAT}.
- ${writing}

Иврит: ${lvl.nikud}.

${CHECKS}`
}

/** "Багрут · תחביר" or "3 класс (ג)" */
export function schoolLessonLabel(l: { bagrut: boolean; track: BagrutTrack | null; grade: number }) {
  if (l.bagrut) return `Багрут${l.track ? ` · ${BAGRUT_TRACKS[l.track].he}` : ""}`
  return `${l.grade} класс (${gradeLetter(l.grade)})`
}
