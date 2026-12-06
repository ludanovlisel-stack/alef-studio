import { db } from "@/server/db"
import {
  blocksToTiptap, exerciseRecord, FLASHCARDS_SCHEMA, flashcardRecord, generateJson, generateJsonList,
  isCompleteFlashcard, LESSON_BLOCKS_SCHEMA,
  type GeneratedFlashcard, type LessonBlock,
} from "@/lib/ai-json"
import { courseLessonPlan, flashcardsPrompt, lessonContentPrompt, materialFromBlocks, type LessonKind } from "@/lib/lesson-method"
import { generateLessonExercises } from "@/lib/exercise-gen"
import { earlierLessonWords } from "@/server/services/lesson-context"
import { getLevelLabel } from "@/lib/utils"
import { chatgptAvailable, type LessonWriter } from "@/lib/openai"

// Whole 60-minute lessons and course plans from the AI, shared by the teacher's "create a course" tool and scripts.

export const LEVEL_DESC: Record<string, string> = {
  ZERO: "нулевой (алфавит, базовые слова)",
  ALEF: "начальный (Алеф)",
  ALEF_PLUS: "начальный+ (Алеф+)",
  BET: "средний (Бет)",
  GIMEL: "средний+ (Гимель)",
  DALET: "продвинутый (Далет)",
  HE: "продвинутый+ (Хей)",
}

/** Content, exercises and flashcards of one lesson, written into the lesson (old ones are hidden, not deleted) */
export async function buildLesson(lessonId: string, opts: { level: string; topic: string; context?: string; minutes?: number; kind?: LessonKind; writer?: LessonWriter }) {
  const lesson = await db.lesson.findUnique({ where: { id: lessonId }, select: { titleRu: true } })
  if (!lesson) throw new Error("Урок не найден")
  const levelDesc = LEVEL_DESC[opts.level] ?? getLevelLabel(opts.level)
  const blocks = await generateJsonList<LessonBlock>({
    model: "claude-sonnet-5-5", writer: opts.writer, maxTokens: 64000, effort: "high", schema: LESSON_BLOCKS_SCHEMA, key: "blocks",
    prompt: lessonContentPrompt({ levelDesc, level: opts.level, title: lesson.titleRu, topic: opts.topic, durationMinutes: opts.minutes ?? 60, context: opts.context ?? "", earlierWords: await earlierLessonWords(lessonId), kind: opts.kind }),
  })
  if (blocks.length < 5) throw new Error(`ИИ вернул слишком короткий урок (${blocks.length} блоков)`)
  // Every kind of lesson ends with «Итог и домашнее задание»: without it the answer broke off half-way
  if (!blocks.some((b) => b.type === "heading" && /итог/i.test(b.text ?? ""))) throw new Error(`ИИ вернул неполный урок (${blocks.length} блоков, нет итога)`)
  const material = materialFromBlocks(blocks as Array<Record<string, unknown>>)
  const [exercises, cards] = await Promise.all([
    generateLessonExercises({ count: 10, title: lesson.titleRu, level: opts.level, topic: opts.topic, material, writer: opts.writer }),
    generateJsonList<GeneratedFlashcard>({ model: "claude-haiku-5-5", writer: opts.writer, maxTokens: 8000, schema: FLASHCARDS_SCHEMA, key: "flashcards",
      prompt: flashcardsPrompt({ count: 12, title: lesson.titleRu, level: opts.level, topic: opts.topic, material, context: "" }) }),
  ])
  const exOk = exercises
  const cardOk = cards.filter(isCompleteFlashcard)
  // A busy database (several lessons written at once) needs more than the default 2 s to start a transaction
  await db.$transaction((tx) => Promise.all([
    tx.lesson.update({ where: { id: lessonId }, data: {
      content: blocksToTiptap(blocks) as never, aiContext: material as never, durationMinutes: opts.minutes ?? 60, aiGenerated: true,
    } }),
    tx.exercise.updateMany({ where: { lessonId }, data: { isActive: false } }),
    tx.flashcard.updateMany({ where: { lessonId }, data: { isActive: false } }),
  ]).then(() => Promise.all([
    tx.exercise.createMany({ data: exOk.map((ex, i) => {
      const r = exerciseRecord(ex)
      return { ...r, lessonId, level: opts.level as never, content: r.content as never, correctAnswer: r.correctAnswer as never, sortOrder: 100 + i, isActive: true }
    }) }),
    tx.flashcard.createMany({ data: cardOk.map((c) => ({ ...flashcardRecord(c), lessonId, level: opts.level as never, isActive: true })) }),
  ])), { maxWait: 30_000, timeout: 60_000 })
  return { blocks: blocks.length, words: material.vocabulary.length, exercises: exOk.length, flashcards: cardOk.length }
}

/* ---------- Course plan ---------- */

export interface PlannedLesson { title: string; topic: string }
export interface CoursePlan { title: string; description: string; lessons: PlannedLesson[] }

const str = { type: "string" } as const
const PLAN_SCHEMA = {
  type: "object", additionalProperties: false, required: ["title", "description", "lessons"],
  properties: {
    title: str, description: str,
    lessons: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "topic"], properties: { title: str, topic: str } } },
  },
}

/** A syllabus for a level: lesson titles in a sensible order, each with what it teaches */
export async function planCourse(level: string, count: number, focus: string): Promise<CoursePlan> {
  const raw = await generateJson<Partial<CoursePlan>>({
    model: "claude-sonnet-5-5", maxTokens: 8000, effort: "high", schema: PLAN_SCHEMA, label: "course-plan",
    prompt: `Ты методист по ивриту для взрослых русскоязычных учеников. Составь программу курса уровня ${LEVEL_DESC[level] ?? level} — ровно ${count} уроков по 60 минут.
${focus ? `Пожелания преподавателя: ${focus}\n` : ""}
Требования:
- уроки идут от простого к сложному, каждый опирается на предыдущие; новые темы чередуются с повторением;
- каждый урок сочетает лексическую тему (быт, город, работа, учёба, здоровье, покупки, путешествия, общество — по уровню) и одну грамматическую тему уровня;
- грамматика соответствует уровню: Алеф — настоящее время, местоимения, יש/אין, предлоги; Алеф+ — прошедшее время пааль, смихут, числа; Бет — будущее время, биньяны пиэль/hифиль, придаточные; Гимель — все биньяны, пассив, косвенная речь; Далет — сложный синтаксис, газетный язык; Хей — академический и литературный язык, стилистика;
- title — короткое название урока на русском (2–6 слов), topic — 1–2 предложения: какие слова и какое правило урок даёт;
- title курса — 2–4 слова, description — 1–2 предложения для ученика.
Не используй слово «ивритский».`,
  })
  const lessons = (raw?.lessons ?? []).map((l) => ({ title: String(l.title ?? "").trim(), topic: String(l.topic ?? "").trim() })).filter((l) => l.title)
  if (!lessons.length) throw new Error("ИИ не составил план. Попробуйте ещё раз.")
  return { title: String(raw?.title ?? "").trim() || `Курс ${getLevelLabel(level)}`, description: String(raw?.description ?? "").trim(), lessons }
}

/** The course with its lessons waiting to be written: each lesson keeps its topic in metadata */
export async function createCourseFromPlan(authorId: string, level: string, plan: CoursePlan) {
  const slugBase = `${level.toLowerCase().replace("_", "-")}-${Date.now().toString(36)}`
  const course = await db.course.create({
    data: { slug: slugBase, titleRu: plan.title, descriptionRu: plan.description || null, level: level as never, isPublished: false },
  })
  for (const [i, l] of plan.lessons.entries()) {
    const lesson = await db.lesson.create({
      data: {
        titleRu: l.title, level: level as never, durationMinutes: 60, status: "DRAFT", authorId, aiGenerated: true,
        metadata: { genStatus: "pending", topic: l.topic, courseId: course.id, position: i + 1, total: plan.lessons.length } as never,
      },
    })
    await db.lessonCoursePosition.create({ data: { courseId: course.id, lessonId: lesson.id, position: i } })
  }
  return course
}

type GenMeta = { genStatus?: string; topic?: string; startedAt?: number; position?: number; total?: number; error?: string }

/**
 * Writes the next waiting lesson of a course. Returns false when nothing is left.
 * A lesson stuck "running" for 10 minutes (a crashed run) is taken again.
 */
export async function buildNextCourseLesson(courseId: string) {
  const positions = await db.lessonCoursePosition.findMany({
    where: { courseId }, orderBy: { position: "asc" },
    include: { lesson: { select: { id: true, titleRu: true, level: true, metadata: true } } },
  })
  // The kind of every lesson comes from its place in the course (grammar → practice → … → review)
  const plan = courseLessonPlan(positions[0]?.lesson.level ?? "ALEF", positions.map((p) => ({
    title: p.lesson.titleRu, topic: ((p.lesson.metadata ?? {}) as GenMeta).topic || p.lesson.titleRu,
  })))
  const waiting = positions.map((p) => p.lesson).find((l) => {
    const m = (l.metadata ?? {}) as GenMeta
    return m.genStatus === "pending" || (m.genStatus === "running" && Date.now() - (m.startedAt ?? 0) > 10 * 60_000)
  })
  if (!waiting) return false
  const meta = (waiting.metadata ?? {}) as GenMeta
  await db.lesson.update({ where: { id: waiting.id }, data: { metadata: { ...meta, genStatus: "running", startedAt: Date.now() } as never } })
  const prev = positions[(meta.position ?? 1) - 2]?.lesson.titleRu
  const next = positions[meta.position ?? 0]?.lesson.titleRu
  const at = positions.findIndex((p) => p.lesson.id === waiting.id)
  const context = `\n\nЭто урок ${meta.position} из ${meta.total} курса.` + (prev ? ` Предыдущий урок: «${prev}».` : "") + (next ? ` Следующий урок: «${next}».` : "")
    + (plan[at]?.context ?? "")
  try {
    // The school writes its lessons with ChatGPT (the owner's choice); Claude only when no OpenAI key is set
    await buildLesson(waiting.id, { level: waiting.level, topic: meta.topic || waiting.titleRu, context, kind: plan[at]?.kind, writer: chatgptAvailable() ? "chatgpt" : "claude" })
    await db.lesson.update({ where: { id: waiting.id }, data: { status: "PUBLISHED", publishedAt: new Date(), metadata: { ...meta, genStatus: "done", error: undefined } as never } })
  } catch (err) {
    // One retry later; after that the lesson stays a draft for the teacher to fill in
    const failed = meta.error ? "failed" : "pending"
    await db.lesson.update({ where: { id: waiting.id }, data: { metadata: { ...meta, genStatus: failed, error: err instanceof Error ? err.message : "ошибка" } as never } })
  }
  return true
}

export function courseGenProgress(lessons: Array<{ metadata: unknown }>) {
  const st = lessons.map((l) => ((l.metadata ?? {}) as GenMeta).genStatus)
  const tracked = st.filter(Boolean).length
  return { total: tracked, done: st.filter((s) => s === "done").length, failed: st.filter((s) => s === "failed").length, waiting: st.filter((s) => s === "pending" || s === "running").length }
}

/** True when a moment lies more than `ms` in the past */
export function olderThan(ts: number, ms: number) {
  return Date.now() - ts > ms
}
