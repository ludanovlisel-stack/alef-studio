import { db } from "@/server/db"
import { generateJsonList } from "@/lib/ai-json"
import { PROOF_SCHEMA, proofreadPrompt, tiptapTexts, type ProofIssue } from "@/lib/proofread"
import { fixScripts, mapStrings } from "@/lib/script-fix"

// One change applied to every text of a lesson: its content, the AI material, active exercises and flashcards.
// Used by the "Проверить иврит" fixes and by maintenance scripts.

type Fix = (value: unknown) => unknown
type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0]

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** Applies `fix` to each part of the lesson and saves what changed; returns how many records changed */
export async function transformLesson(lessonId: string, fix: Fix) {
  const l = await db.lesson.findUnique({
    where: { id: lessonId },
    include: { exercises: { where: { isActive: true } }, flashcards: { where: { isActive: true } } },
  })
  if (!l) return 0
  const ops: Array<(tx: Tx) => Promise<unknown>> = []
  const content = fix(l.content)
  const aiContext = fix(l.aiContext)
  if (!same(content, l.content) || !same(aiContext, l.aiContext)) {
    ops.push((tx) => tx.lesson.update({ where: { id: l.id }, data: { content: content as never, aiContext: aiContext as never } }))
  }
  for (const e of l.exercises) {
    const before = { titleRu: e.titleRu, instructions: e.instructions, content: e.content, correctAnswer: e.correctAnswer, explanation: e.explanation }
    const after = fix(before) as typeof before
    if (!same(before, after)) ops.push((tx) => tx.exercise.update({ where: { id: e.id }, data: { ...after, content: after.content as never, correctAnswer: after.correctAnswer as never } }))
  }
  for (const f of l.flashcards) {
    const before = { wordHe: f.wordHe, wordHeVowels: f.wordHeVowels, translationRu: f.translationRu, partOfSpeech: f.partOfSpeech, exampleHe: f.exampleHe, exampleRu: f.exampleRu }
    const after = fix(before) as typeof before
    if (!same(before, after)) ops.push((tx) => tx.flashcard.update({ where: { id: f.id }, data: after }))
  }
  // All or nothing; a long lesson on a busy database needs more than the default 5 seconds
  if (ops.length) await db.$transaction(async (tx) => { for (const op of ops) await op(tx) }, { timeout: 60_000, maxWait: 20_000 })
  return ops.length
}

/**
 * The proofreading pass: mixed-alphabet letters are mended right away (no AI needed), then the AI lists
 * the remaining clear mistakes. Only suggestions pointing at text really present in the lesson are returned.
 */
export async function proofreadLessonById(lessonId: string) {
  const mended = await transformLesson(lessonId, (v) => mapStrings(v, fixScripts))
  const l = await db.lesson.findUnique({
    where: { id: lessonId },
    include: { exercises: { where: { isActive: true } }, flashcards: { where: { isActive: true } } },
  })
  if (!l) return { mended, issues: [] as ProofIssue[] }
  const material = [
    "ТЕКСТ УРОКА:", ...tiptapTexts(l.content),
    "УПРАЖНЕНИЯ:", ...l.exercises.map((e) => JSON.stringify({ title: e.titleRu, instructions: e.instructions, content: e.content, answer: e.correctAnswer, explanation: e.explanation })),
    "КАРТОЧКИ:", ...l.flashcards.map((f) => JSON.stringify({ he: f.wordHe, vowels: f.wordHeVowels, ru: f.translationRu, pos: f.partOfSpeech, exHe: f.exampleHe, exRu: f.exampleRu })),
  ].join("\n")
  const issues = await generateJsonList<ProofIssue>({
    model: "claude-sonnet-5-5", maxTokens: 8000, effort: "high", schema: PROOF_SCHEMA, key: "issues",
    prompt: proofreadPrompt(l.titleRu, material),
  })
  const haystack = JSON.stringify([l.content, l.exercises, l.flashcards])
  const usable = issues.filter((i) => i.wrong && i.right && i.wrong !== i.right && haystack.includes(JSON.stringify(i.wrong).slice(1, -1)))
  return { mended, issues: usable }
}
