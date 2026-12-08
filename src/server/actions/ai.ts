"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { getAI } from "@/lib/ai"
import { revalidatePath } from "next/cache"
import {
  generateJsonList, blocksToTiptap, isCompleteFlashcard, exerciseRecord, flashcardRecord,
  LESSON_BLOCKS_SCHEMA, FLASHCARDS_SCHEMA,
  type LessonBlock, type GeneratedExercise, type GeneratedFlashcard,
} from "@/lib/ai-json"
import {
  asLessonMaterial, flashcardsPrompt, lessonContentPrompt, materialFromBlocks,
} from "@/lib/lesson-method"
import { clampCount, generateLessonExercises, MAX_EXERCISES, MAX_FLASHCARDS } from "@/lib/exercise-gen"
import { asLessonWriter, asWriterEffort, chatgptAvailable } from "@/lib/openai"
import { earlierLessonWords, existingExercises } from "@/server/services/lesson-context"
import { spendAi } from "@/server/services/ai-quota"

/** Which AIs can write lesson texts: ChatGPT only once its key is set in the site's settings */
export async function getLessonWriters() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") return { chatgpt: false }
  return { chatgpt: chatgptAvailable() }
}

const MODEL = "claude-sonnet-5-5"
const MODEL_FAST = "claude-haiku-5-5"

const LEVEL_LABELS: Record<string, string> = {
  ZERO: "нулевой (алфавит, базовые слова)",
  ALEF: "начальный (Алеф)",
  ALEF_PLUS: "начальный+ (Алеф+)",
  BET: "средний (Бет)",
  GIMEL: "средний+ (Гимель)",
  DALET: "продвинутый (Далет)",
  HE: "продвинутый+ (Хей)",
}

async function saveExercises(lessonId: string, level: string, exercises: GeneratedExercise[]) {
  const maxOrder = await db.exercise.findFirst({
    where: { lessonId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  })
  const sortOrder = (maxOrder?.sortOrder ?? -1) + 1
  return db.exercise.createMany({
    data: exercises.map((ex, i) => {
      const rec = exerciseRecord(ex)
      return {
        ...rec,
        lessonId,
        level: level as never,
        content: rec.content as never,
        correctAnswer: rec.correctAnswer as never,
        sortOrder: sortOrder + i,
        isActive: true,
      }
    }),
  })
}

async function saveFlashcards(lessonId: string, level: string, cards: GeneratedFlashcard[]) {
  return db.flashcard.createMany({
    data: cards.map((card) => ({ ...flashcardRecord(card), lessonId, level: level as never, isActive: true })),
  })
}

// ─── Generate lesson content ─────────────────────────────────────────────────

export async function generateLessonContent(input: {
  lessonId: string
  topic: string
  level: string
  language?: string
  writer?: "claude" | "chatgpt"
  /** A faster retry for ChatGPT when the lesson did not fit in the server's time */
  effort?: "low" | "medium" | "high"
}) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }

  const lesson = await db.lesson.findUnique({
    where: { id: input.lessonId },
    select: { id: true, titleRu: true, level: true, authorId: true, durationMinutes: true },
  })
  if (!lesson || lesson.authorId !== session.user.id) {
    return { success: false as const, error: "Урок не найден" }
  }

  const levelDesc = LEVEL_LABELS[input.level] ?? input.level

  try {
    const blocks = await generateJsonList<LessonBlock>({
      model: MODEL,
      writer: asLessonWriter(input.writer),
      maxTokens: 32000,
      effort: asWriterEffort(input.effort),
      schema: LESSON_BLOCKS_SCHEMA,
      key: "blocks",
      prompt: lessonContentPrompt({
        levelDesc, level: input.level, title: lesson.titleRu, topic: input.topic, durationMinutes: lesson.durationMinutes,
        earlierWords: await earlierLessonWords(lesson.id),
      }),
    })
    if (!blocks.length) return { success: false as const, error: "ИИ вернул пустой урок. Попробуйте ещё раз." }

    await db.lesson.update({
      where: { id: input.lessonId },
      data: {
        content: blocksToTiptap(blocks) as never,
        aiContext: materialFromBlocks(blocks as Array<Record<string, unknown>>) as never,
      },
    })
    revalidatePath(`/teacher/lessons/${input.lessonId}`)

    return { success: true as const, blocks }
  } catch (err) {
    console.error("[ai] generateLessonContent", err)
    const msg = err instanceof Error ? err.message : "Ошибка AI"
    return { success: false as const, error: msg }
  }
}

// ─── Generate exercises ───────────────────────────────────────────────────────

export async function generateExercises(input: {
  lessonId: string
  count: number
  topic: string
  level: string
}) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }

  const lesson = await db.lesson.findUnique({
    where: { id: input.lessonId },
    select: { id: true, titleRu: true, level: true, authorId: true, aiContext: true },
  })
  if (!lesson || lesson.authorId !== session.user.id) {
    return { success: false as const, error: "Урок не найден" }
  }

  try {
    const exercises = await generateLessonExercises({
      count: input.count, title: lesson.titleRu, level: input.level, topic: input.topic, material: asLessonMaterial(lesson.aiContext),
      existing: await existingExercises(lesson.id),
    })

    const created = await saveExercises(input.lessonId, input.level, exercises)
    revalidatePath(`/teacher/lessons/${input.lessonId}`)
    return { success: true as const, count: created.count }
  } catch (err) {
    console.error("[ai] generateExercises", err)
    const msg = err instanceof Error ? err.message : "Ошибка AI"
    return { success: false as const, error: msg }
  }
}

// ─── Generate flashcards ──────────────────────────────────────────────────────

export async function generateFlashcards(input: {
  lessonId: string
  count: number
  topic: string
  level: string
}) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }

  const lesson = await db.lesson.findUnique({
    where: { id: input.lessonId },
    select: { id: true, titleRu: true, level: true, authorId: true, aiContext: true },
  })
  if (!lesson || lesson.authorId !== session.user.id) {
    return { success: false as const, error: "Урок не найден" }
  }

  try {
    const cards = (await generateJsonList<GeneratedFlashcard>({
      model: MODEL_FAST,
      maxTokens: 8000,
      schema: FLASHCARDS_SCHEMA,
      key: "flashcards",
      prompt: flashcardsPrompt({ count: input.count, title: lesson.titleRu, level: input.level, topic: input.topic, material: asLessonMaterial(lesson.aiContext) }),
    })).filter(isCompleteFlashcard)

    const created = await saveFlashcards(input.lessonId, input.level, cards)
    revalidatePath(`/teacher/lessons/${input.lessonId}`)
    return { success: true as const, count: created.count }
  } catch (err) {
    console.error("[ai] generateFlashcards", err)
    const msg = err instanceof Error ? err.message : "Ошибка AI"
    return { success: false as const, error: msg }
  }
}

// ─── Get teacher's students for AI chat context ───────────────────────────────

export async function getStudentsForAI() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") return []

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) return []

  return db.studentProfile.findMany({
    where: { teacherId: teacher.id, archivedAt: null },
    select: { id: true, firstName: true, lastName: true, currentLevel: true, goals: true },
    orderBy: { firstName: "asc" },
  })
}

// ─── Get a student's recent lesson titles for AI context ─────────────────────

async function getStudentRecentLessons(studentId: string): Promise<string[]> {
  const assignments = await db.lessonAssignment.findMany({
    where: { studentId },
    select: { lesson: { select: { titleRu: true } } },
    orderBy: { assignedAt: "desc" },
    take: 10,
  })
  return assignments.map((a) => a.lesson.titleRu)
}

// ─── Create a new lesson from an AI chat conversation ────────────────────────

export async function createLessonFromChat(input: {
  conversation: { role: string; content: string }[]
  studentId?: string
  level?: string
  exCount?: number
  fcCount?: number
}) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }

  const level = input.level ?? "ZERO"
  const exCount = clampCount(input.exCount, 1, MAX_EXERCISES, 6)
  const fcCount = clampCount(input.fcCount, 1, MAX_FLASHCARDS, 10)

  const conversationText = input.conversation
    .map((m) => `${m.role === "user" ? "Преподаватель" : "ИИ"}: ${m.content}`)
    .join("\n\n")

  let studentContext = ""
  if (input.studentId) {
    const student = await db.studentProfile.findFirst({
      where: { id: input.studentId, teacher: { userId: session.user.id } },
      select: { firstName: true, lastName: true, currentLevel: true, goals: true },
    })
    if (student) {
      const pastLessons = await getStudentRecentLessons(input.studentId)
      studentContext = `\n\nУченик: ${student.firstName} ${student.lastName}, уровень ${student.currentLevel}${student.goals ? `, цели: ${student.goals}` : ""}.${pastLessons.length ? `\nПройденные уроки: ${pastLessons.join(", ")}.` : ""}`
    }
  }

  try {
    const ai = getAI()

    // Step 1: Extract lesson title and topic from conversation
    const metaRes = await ai.messages.create({
      model: MODEL,
      max_tokens: 2000,
      output_config: {
        effort: "low",
        format: {
          type: "json_schema",
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["titleRu", "topic"],
            properties: { titleRu: { type: "string" }, topic: { type: "string" } },
          },
        },
      },
      messages: [{
        role: "user",
        content: `На основе этой беседы преподавателя с ИИ-ассистентом по ивриту${studentContext ? ` (контекст ученика: ${studentContext.trim()})` : ""} определи:
1. titleRu — название урока (краткое, на русском, 3–7 слов)
2. topic — основная тема урока (1–2 предложения)

Беседа:
${conversationText.slice(0, 3000)}`,
      }],
    })

    const metaText = metaRes.content.find((c) => c.type === "text")
    let titleRu = "Урок из ИИ-беседы"
    let topic = ""
    if (metaText?.type === "text") {
      try {
        const meta = JSON.parse(metaText.text) as { titleRu?: string; topic?: string }
        if (meta.titleRu) titleRu = meta.titleRu
        if (meta.topic) topic = meta.topic
      } catch { /* use defaults */ }
    }
    if (!topic) topic = titleRu

    // Step 2: Create the lesson record
    const lesson = await db.lesson.create({
      data: {
        titleRu,
        titleHe: "",
        level: level as never,
        status: "DRAFT",
        authorId: session.user.id,
        durationMinutes: 60,
        tags: [],
      },
    })

    // Step 3: Generate full lesson content using the conversation as context
    const materialContext = `Контекст беседы преподавателя с ИИ-ассистентом:\n${conversationText.slice(0, 5000)}${studentContext}`
    const result = await generateFullLesson({
      lessonId: lesson.id,
      topic,
      level,
      exCount,
      fcCount,
      materialContext,
    })

    if (!result.success) {
      // Clean up the empty lesson on failure
      await db.lesson.delete({ where: { id: lesson.id } })
      return { success: false as const, error: result.error }
    }

    return {
      success: true as const,
      lessonId: lesson.id,
      lessonTitle: titleRu,
      blocksCount: result.blocksCount,
      exercisesCount: result.exercisesCount,
      flashcardsCount: result.flashcardsCount,
    }
  } catch (err) {
    console.error("[ai] createLessonFromChat", err)
    const msg = err instanceof Error ? err.message : "Ошибка AI"
    return { success: false as const, error: msg }
  }
}

// ─── Get teacher's lessons for the selector ───────────────────────────────────

export async function getTeacherLessons() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") return []

  return db.lesson.findMany({
    where: { authorId: session.user.id, deletedAt: null },
    select: { id: true, titleRu: true, level: true, status: true },
    orderBy: { createdAt: "desc" },
  })
}

// ─── Get teacher's materials for AI context ───────────────────────────────────

export async function getMaterialsForAI() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") return []

  return db.material.findMany({
    where: { uploadedBy: session.user.id, deletedAt: null, status: "READY" },
    select: { id: true, title: true, type: true, extractedText: true, folder: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  })
}

// ─── Generate full lesson (content + exercises + flashcards) ──────────────────

export async function generateFullLesson(input: {
  lessonId: string
  topic: string
  level: string
  exCount?: number
  fcCount?: number
  materialContext?: string
}) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }

  const lesson = await db.lesson.findUnique({
    where: { id: input.lessonId },
    select: { id: true, titleRu: true, level: true, authorId: true, durationMinutes: true },
  })
  if (!lesson || lesson.authorId !== session.user.id) {
    return { success: false as const, error: "Урок не найден" }
  }

  const levelDesc = LEVEL_LABELS[input.level] ?? input.level
  const exCount = clampCount(input.exCount, 1, MAX_EXERCISES, 8)
  const fcCount = clampCount(input.fcCount, 1, MAX_FLASHCARDS, 15)

  const contextBlock = input.materialContext
    ? `\n\nДополнительный материал от преподавателя (используй как контекст):\n${input.materialContext.slice(0, 6000)}`
    : ""

  try {
    // Content first: its vocabulary and phrases drive the exercises and flashcards
    const blocks = await generateJsonList<LessonBlock>({
      model: MODEL,
      maxTokens: 32000,
      effort: "high",
      schema: LESSON_BLOCKS_SCHEMA,
      key: "blocks",
      prompt: lessonContentPrompt({
        levelDesc, level: input.level, title: lesson.titleRu, topic: input.topic,
        durationMinutes: lesson.durationMinutes, context: contextBlock, earlierWords: await earlierLessonWords(lesson.id),
      }),
    })
    if (!blocks.length) return { success: false as const, error: "ИИ вернул пустой урок. Попробуйте ещё раз." }
    const material = materialFromBlocks(blocks as Array<Record<string, unknown>>)

    const [exercises, cards] = await Promise.all([
      generateLessonExercises({ count: exCount, title: lesson.titleRu, level: input.level, topic: input.topic, material, context: contextBlock, existing: await existingExercises(lesson.id) }),
      generateJsonList<GeneratedFlashcard>({
        model: MODEL_FAST,
        maxTokens: 8000,
        schema: FLASHCARDS_SCHEMA,
        key: "flashcards",
        prompt: flashcardsPrompt({ count: fcCount, title: lesson.titleRu, level: input.level, topic: input.topic, material, context: contextBlock }),
      }).then((list) => list.filter(isCompleteFlashcard)),
    ])

    await db.lesson.update({
      where: { id: input.lessonId },
      data: { content: blocksToTiptap(blocks) as never, aiContext: material as never },
    })
    const createdExercises = await saveExercises(input.lessonId, input.level, exercises)
    const createdCards = await saveFlashcards(input.lessonId, input.level, cards)

    revalidatePath(`/teacher/lessons/${input.lessonId}`)

    return {
      success: true as const,
      blocksCount: blocks.length,
      exercisesCount: createdExercises.count,
      flashcardsCount: createdCards.count,
    }
  } catch (err) {
    console.error("[ai] generateFullLesson", err)
    const msg = err instanceof Error ? err.message : "Ошибка AI"
    return { success: false as const, error: msg }
  }
}
