export const maxDuration = 300

import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"
import {
  generateJsonList, blocksToTiptap, isCompleteFlashcard, exerciseRecord, flashcardRecord,
  LESSON_BLOCKS_SCHEMA, FLASHCARDS_SCHEMA,
  type LessonBlock, type GeneratedFlashcard,
} from "@/lib/ai-json"
import {
  asLessonMaterial, flashcardsPrompt, lessonContentPrompt, materialFromBlocks,
} from "@/lib/lesson-method"
import { clampCount, generateLessonExercises, MAX_FLASHCARDS } from "@/lib/exercise-gen"
import { asLessonWriter, asWriterEffort } from "@/lib/openai"
import { earlierLessonWords, existingExercises } from "@/server/services/lesson-context"
import { spendAi } from "@/server/services/ai-quota"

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

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  { const over = await spendAi(); if (over) return NextResponse.json({ error: over }, { status: 429 }) }

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY not configured" }, { status: 503 })
  }

  // step=1: content, step=2: exercises, step=3: flashcards — one AI call per request
  const { lessonId, topic, level, exCount = 8, fcCount = 15, materialContext, step = 1, writer: rawWriter, replace = false, effort: rawEffort } = await req.json() as {
    lessonId: string
    topic: string
    level: string
    exCount?: number
    fcCount?: number
    materialContext?: string
    step?: number
    writer?: string
    /** Redoing a lesson: its old exercises and flashcards are hidden, not added to */
    replace?: boolean
    /** A faster retry for ChatGPT when the lesson did not fit in the server's 5 minutes */
    effort?: string
  }
  // The lesson text can be written by ChatGPT; exercises and flashcards stay with Claude
  const writer = asLessonWriter(rawWriter)

  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    select: { id: true, titleRu: true, level: true, authorId: true, durationMinutes: true, aiContext: true },
  })
  if (!lesson || lesson.authorId !== session.user.id) {
    return NextResponse.json({ error: "Урок не найден" }, { status: 404 })
  }

  const levelDesc = LEVEL_LABELS[level] ?? level
  const contextBlock = materialContext
    ? `\n\nДополнительный материал от преподавателя:\n${materialContext.slice(0, 6000)}`
    : ""

  const encoder = new TextEncoder()

  const readable = new ReadableStream({
    async start(controller) {
      function send(data: object) {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`))
        } catch { /* controller closed */ }
      }

      try {
        if (step === 1) {
          send({ type: "status", step: 1, text: writer === "chatgpt" ? "ChatGPT пишет содержание урока..." : "Генерирую содержание урока..." })

          const blocks = await generateJsonList<LessonBlock>({
            model: MODEL,
            writer,
            maxTokens: 64000,
            effort: asWriterEffort(rawEffort),
            schema: LESSON_BLOCKS_SCHEMA,
            key: "blocks",
            onProgress: () => send({ type: "progress", step: 1 }),
            prompt: lessonContentPrompt({
              levelDesc, level, title: lesson.titleRu, topic, durationMinutes: lesson.durationMinutes, context: contextBlock,
              earlierWords: await earlierLessonWords(lesson.id),
            }),
          })

          if (!blocks.length) throw new Error("ИИ вернул пустой урок. Попробуйте ещё раз.")
          // The lesson's vocabulary and phrases drive the exercises and flashcards of steps 2 and 3
          const material = materialFromBlocks(blocks as Array<Record<string, unknown>>)
          await db.lesson.update({
            where: { id: lessonId },
            data: { content: blocksToTiptap(blocks) as never, aiContext: material as never },
          })
          send({ type: "step_done", step: 1, blocksCount: blocks.length })

        } else if (step === 2) {
          send({ type: "status", step: 2, text: "Создаю упражнения..." })

          if (replace) await db.exercise.updateMany({ where: { lessonId, isActive: true }, data: { isActive: false } })
          const exercises = await generateLessonExercises({
            count: exCount, title: lesson.titleRu, level, topic, material: asLessonMaterial(lesson.aiContext), context: contextBlock,
            existing: await existingExercises(lesson.id), writer,
            onProgress: () => send({ type: "progress", step: 2 }),
          })

          const maxOrder = await db.exercise.findFirst({
            where: { lessonId },
            orderBy: { sortOrder: "desc" },
            select: { sortOrder: true },
          })
          const sortOrder = (maxOrder?.sortOrder ?? -1) + 1

          const created = await db.exercise.createMany({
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
          send({ type: "step_done", step: 2, count: created.count })

        } else if (step === 3) {
          send({ type: "status", step: 3, text: "Создаю словарные карточки..." })

          const cards = (await generateJsonList<GeneratedFlashcard>({
            model: MODEL_FAST,
            writer,
            maxTokens: 8000,
            schema: FLASHCARDS_SCHEMA,
            key: "flashcards",
            onProgress: () => send({ type: "progress", step: 3 }),
            prompt: flashcardsPrompt({
              count: clampCount(fcCount, 1, MAX_FLASHCARDS, 15), title: lesson.titleRu, level, topic, material: asLessonMaterial(lesson.aiContext), context: contextBlock,
            }),
          })).filter(isCompleteFlashcard)

          if (replace) await db.flashcard.updateMany({ where: { lessonId, isActive: true }, data: { isActive: false } })
          const created = await db.flashcard.createMany({
            data: cards.map((card) => ({
              ...flashcardRecord(card),
              lessonId,
              level: level as never,
              isActive: true,
            })),
          })

          revalidatePath(`/teacher/lessons/${lessonId}`)
          send({ type: "done", flashcardsCount: created.count })
        }
      } catch (err) {
        console.error("[generate-full] step", step, err)
        const msg = err instanceof Error ? err.message : "Ошибка генерации"
        send({ type: "error", error: msg })
      } finally {
        controller.close()
      }
    },
  })

  return new NextResponse(readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  })
}
