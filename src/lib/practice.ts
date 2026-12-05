// Practice sections for students: interactive tasks built from the words, phrases and
// exercises of the student's own lessons. A fresh random set is built on every visit.
import type { ExerciseData } from "@/types/exercise"
import { shuffle } from "@/lib/shuffle"

export const PRACTICE_SECTIONS = ["words", "reading", "speaking", "grammar", "test", "homework"] as const
export type PracticeSection = (typeof PRACTICE_SECTIONS)[number]

export const PRACTICE_META: Record<PracticeSection, { title: string; he: string; emoji: string; hint: string }> = {
  words: { title: "Карточки слов", he: "כרטיסיות מילים", emoji: "🃏", hint: "Узнай слово и вспомни перевод" },
  reading: { title: "Чтение", he: "קריאה", emoji: "📖", hint: "Читай фразы и слова без огласовок" },
  speaking: { title: "Разговор", he: "שיחה", emoji: "💬", hint: "Говори фразы вслух и собирай их" },
  grammar: { title: "Грамматика", he: "דקדוק", emoji: "📝", hint: "Правила на примерах из уроков" },
  test: { title: "Мини-тесты", he: "בחנים", emoji: "⭐", hint: "10 вопросов вперемешку" },
  homework: { title: "Домашние задания", he: "שיעורי בית", emoji: "🏠", hint: "Задания от преподавателя" },
}

/** Sections whose tasks the teacher can edit (homework has its own pages) */
export const PRACTICE_TASK_SECTIONS = ["words", "reading", "speaking", "grammar", "test"] as const
export type PracticeTaskSection = (typeof PRACTICE_TASK_SECTIONS)[number]

export function isPracticeTaskSection(v: string | null | undefined): v is PracticeTaskSection {
  return !!v && (PRACTICE_TASK_SECTIONS as readonly string[]).includes(v)
}

/** Where the automatic tasks of each section come from, shown to the teacher */
export const PRACTICE_AUTO_SOURCE: Record<PracticeTaskSection, string> = {
  words: "слова из карточек уроков ученика: «что означает слово», «вспомни слово», «соедини пары»",
  reading: "фразы-примеры из карточек и слова без огласовок",
  speaking: "«скажи вслух» — фразы из карточек с проверкой голоса, «собери фразу» и диалоги из упражнений уроков",
  grammar: "упражнения уроков на правила: артикль, род, число, формы глаголов, «найди ошибку», дагеш; если в уроках ученика их мало — из опубликованных уроков его уровня",
  test: "10 вопросов вперемешку из всех разделов",
}

export type PracticeAutoSettings = Record<PracticeTaskSection, boolean>
export const DEFAULT_PRACTICE_AUTO: PracticeAutoSettings = { words: true, reading: true, speaking: true, grammar: true, test: true }

export function isPracticeSection(v: string): v is PracticeSection {
  return (PRACTICE_SECTIONS as readonly string[]).includes(v)
}

export interface PracticeWord {
  he: string // with nikud when available
  plain: string // without nikud
  ru: string
  exHe: string | null
  exRu: string | null
}

const GRAMMAR_RE = /артикл|род[аеу]?\b|женск|мужск|множеств|единствен|мн\.\s?ч|местоим|согласов|глагол|форм[аыу]|дагеш|бегадкефат|предлог|быть|у меня есть|нету|признак|спряж|время|времен|прилагат|биньян|смихут|окончани|числительн|притяжат|суффикс|корн[яеи]|повелит|инфинитив|будущ|прошедш|отрицани|порядок слов/i

/**
 * A rule exercise: verb forms and «найди ошибку» always, others by a grammar word in the title or the task.
 * Free writing and listening are left out: they need a teacher or an audio file.
 */
export function isGrammarExercise(e: Pick<ExerciseData, "type" | "titleRu" | "instructions">) {
  if (e.type === "VERB_FORM" || e.type === "ERROR_CORRECTION") return true
  if (e.type === "WRITTEN" || e.type === "LISTENING" || e.type === "SPEAK") return false
  return GRAMMAR_RE.test(`${e.titleRu ?? ""} ${e.instructions ?? ""}`)
}
const DIALOGUE_RE = /диалог|как спросить|ответ|откуда|приветств|благодар|доброе утро|знакомств|как дела|разговор/i


const norm = (s: string) => s.trim().toLowerCase()

// The correct option plus up to n distinct distractors from the pool, in random order
function options(correct: string, pool: string[], n: number): string[] | null {
  const seen = new Set([norm(correct)])
  const extra: string[] = []
  for (const p of shuffle(pool)) {
    if (extra.length >= n) break
    if (!p || seen.has(norm(p))) continue
    seen.add(norm(p))
    extra.push(p)
  }
  return extra.length >= 2 ? shuffle([correct, ...extra]) : null
}

function task(id: string, partial: Omit<ExerciseData, "id" | "level" | "sortOrder">): ExerciseData {
  return { id: `gen:${id}`, level: "ZERO", sortOrder: 0, ...partial }
}

/* ---------- Task builders ---------- */

function heToRu(w: PracticeWord, words: PracticeWord[], id: string) {
  const opts = options(w.ru, words.map((x) => x.ru), 3)
  if (!opts) return null
  return task(id, {
    type: "SINGLE_CHOICE",
    titleRu: "Что означает слово?",
    content: { question: "Выберите перевод:", questionHe: w.he, options: opts },
    correctAnswer: { answer: w.ru },
    explanation: `${w.he} — ${w.ru}`,
  })
}

function ruToHe(w: PracticeWord, words: PracticeWord[], id: string) {
  const opts = options(w.he, words.map((x) => x.he), 3)
  if (!opts) return null
  return task(id, {
    type: "SINGLE_CHOICE",
    titleRu: "Вспомни слово",
    content: { question: `Как на иврите «${w.ru}»?`, options: opts },
    correctAnswer: { answer: w.he },
    explanation: `«${w.ru}» — ${w.he}`,
  })
}

function matching(group: PracticeWord[], id: string) {
  const pairs = group.map((w) => ({ left: w.he, right: w.ru }))
  return task(id, {
    type: "MATCHING",
    titleRu: "Соедини пары",
    instructions: "Соедините слово на иврите с переводом.",
    content: { pairs },
    correctAnswer: { pairs },
    explanation: group.map((w) => `${w.he} — ${w.ru}`).join("; "),
  })
}

function readPhrase(w: PracticeWord, phrases: PracticeWord[], id: string) {
  const opts = options(w.exRu!, phrases.map((x) => x.exRu!), 3)
  if (!opts) return null
  return task(id, {
    type: "SINGLE_CHOICE",
    titleRu: "Прочитай фразу",
    content: { question: "Прочитайте фразу вслух и выберите перевод:", questionHe: w.exHe!, options: opts },
    correctAnswer: { answer: w.exRu! },
    explanation: `${w.exHe} — ${w.exRu}`,
  })
}

function readPlain(w: PracticeWord, words: PracticeWord[], id: string) {
  const opts = options(w.ru, words.map((x) => x.ru), 3)
  if (!opts) return null
  return task(id, {
    type: "SINGLE_CHOICE",
    titleRu: "Слово без огласовок",
    content: { question: "Прочитайте слово без огласовок. Что оно означает?", questionHe: w.plain, options: opts },
    correctAnswer: { answer: w.ru },
    explanation: `${w.plain} = ${w.he} — ${w.ru}`,
  })
}

function buildPhrase(w: PracticeWord, id: string) {
  const words = w.exHe!.trim().split(/\s+/)
  return task(id, {
    type: "SENTENCE_BUILD",
    titleRu: "Собери фразу",
    content: { words, instruction: `Соберите фразу: «${w.exRu}»` },
    correctAnswer: { sentence: words.join(" ") },
    explanation: `${w.exHe} — ${w.exRu}`,
  })
}

/** Say the phrase aloud; the recognised words are checked against it */
function speakPhrase(he: string, ru: string | null, id: string) {
  return task(id, {
    type: "SPEAK",
    titleRu: "Скажи вслух",
    content: { phrase: he, ru: ru ?? undefined },
    correctAnswer: { phrase: he },
    explanation: ru ? `${he} — ${ru}` : null,
  })
}

/* ---------- Sessions ---------- */

const wordCount = (w: PracticeWord) => w.exHe?.trim().split(/\s+/).length ?? 0
const usablePhrase = (w: PracticeWord) => !!w.exRu && wordCount(w) >= 2 && wordCount(w) <= 7

function wordsSession(words: PracticeWord[], count = 10): ExerciseData[] {
  if (words.length < 3) return []
  const picked = shuffle(words)
  const out: ExerciseData[] = []
  for (let i = 0; out.length < count && i < count * 2; i++) {
    const w = picked[i % picked.length]
    const slot = out.length
    if ((slot === 3 || slot === 8) && words.length >= 4) {
      out.push(matching(shuffle(words).slice(0, 4), `match-${slot}`))
      continue
    }
    const t = slot % 2 === 0 ? heToRu(w, words, `he-${slot}`) : ruToHe(w, words, `ru-${slot}`)
    if (t) out.push(t)
  }
  return out
}

function readingSession(words: PracticeWord[], count = 8): ExerciseData[] {
  const phrases = uniqueBy(words.filter((w) => w.exHe && w.exRu), (w) => w.exHe!)
  const plain = words.filter((w) => w.plain !== w.he)
  const out: ExerciseData[] = []
  const phraseTasks = shuffle(phrases).slice(0, Math.min(5, count)).map((w, i) => readPhrase(w, phrases, `phrase-${i}`))
  const plainTasks = shuffle(plain).slice(0, count).map((w, i) => readPlain(w, words, `plain-${i}`))
  for (const t of [...phraseTasks, ...plainTasks]) if (t && out.length < count) out.push(t)
  return shuffle(out)
}

const SPOKEN_TASKS = 5

function speakingSession(words: PracticeWord[], exercises: ExerciseData[], count = 10, voice = true): ExerciseData[] {
  const phrases = uniqueBy(words.filter(usablePhrase), (w) => w.exHe!)
  // Half the set is said aloud: phrases first, single words (with their vowel points) when phrases run out
  const spoken: ExerciseData[] = []
  if (voice) {
    const sayPhrases = shuffle(phrases).slice(0, SPOKEN_TASKS)
    sayPhrases.forEach((w, i) => spoken.push(speakPhrase(w.exHe!, w.exRu, `say-${i}`)))
    const sayWords = shuffle(uniqueBy(words.filter((w) => w.he && w.ru), (w) => w.he)).slice(0, SPOKEN_TASKS - spoken.length)
    sayWords.forEach((w, i) => spoken.push(speakPhrase(w.he, w.ru, `say-word-${i}`)))
  }
  const said = new Set(spoken.map((t) => (t.correctAnswer as { phrase: string }).phrase))
  const dialogues = shuffle(exercises.filter((e) => DIALOGUE_RE.test(e.titleRu ?? ""))).slice(0, 2)
  // Two-word phrases are too easy to assemble: use them only when longer ones run out;
  // phrases just said aloud are assembled only when the others run out too
  const byLength = (list: PracticeWord[]) => [...shuffle(list.filter((w) => wordCount(w) >= 3)), ...shuffle(list.filter((w) => wordCount(w) < 3))]
  const longFirst = [...byLength(phrases.filter((w) => !said.has(w.exHe!))), ...byLength(phrases.filter((w) => said.has(w.exHe!)))]
  const builds = longFirst.slice(0, Math.max(0, count - spoken.length - dialogues.length)).map((w, i) => buildPhrase(w, `build-${i}`))
  return shuffle([...spoken, ...dialogues, ...builds])
}

function grammarSession(exercises: ExerciseData[], count = 10): ExerciseData[] {
  return shuffle(exercises.filter(isGrammarExercise)).slice(0, count)
}

function testSession(words: PracticeWord[], exercises: ExerciseData[]): ExerciseData[] {
  const fromLessons = shuffle(exercises).slice(0, 4)
  const vocab = wordsSession(words, 4).filter((t) => t.type !== "MATCHING").slice(0, 3)
  const reading = readingSession(words, 2)
  const build = speakingSession(words, [], 1, false)
  return shuffle([...fromLessons, ...vocab, ...reading, ...build]).slice(0, 10)
}

const SESSION_SIZE = 10

/**
 * The teacher's own tasks for the section come first; automatic tasks fill the set up to 10,
 * unless the teacher switched them off for this section.
 */
export function buildPracticeSession(
  section: PracticeSection,
  words: PracticeWord[],
  exercises: ExerciseData[],
  own: ExerciseData[] = [],
  auto = true,
): ExerciseData[] {
  const mine = shuffle(own).slice(0, auto ? SESSION_SIZE : 15)
  if (!auto) return mine
  const generated = autoSession(section, words, exercises).slice(0, Math.max(0, SESSION_SIZE - mine.length))
  return mine.length ? shuffle([...mine, ...generated]) : generated
}

function autoSession(section: PracticeSection, words: PracticeWord[], exercises: ExerciseData[]): ExerciseData[] {
  switch (section) {
    case "words": return wordsSession(words)
    case "reading": return readingSession(words)
    case "speaking": return speakingSession(words, exercises)
    case "grammar": return grammarSession(exercises)
    case "test": return testSession(words, exercises)
    default: return []
  }
}

export function uniqueBy<T>(arr: T[], key: (x: T) => string): T[] {
  const seen = new Set<string>()
  return arr.filter((x) => {
    const k = norm(key(x))
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/** Unique per built session, so "Ещё раз" remounts the client state */
export function newSessionId() {
  return Math.random().toString(36).slice(2)
}
