"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { getAI } from "@/lib/ai"
import { revalidatePath } from "next/cache"

const MODEL = "claude-haiku-5-5"

// ─── Generate lesson content ─────────────────────────────────────────────────

export async function generateLessonContent(input: {
  lessonId: string
  topic: string
  level: string
  language?: string
}) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }

  const lesson = await db.lesson.findUnique({
    where: { id: input.lessonId },
    select: { id: true, titleRu: true, level: true, authorId: true },
  })
  if (!lesson || lesson.authorId !== session.user.id) {
    return { success: false as const, error: "Урок не найден" }
  }

  const levelLabels: Record<string, string> = {
    ZERO: "нулевой (алфавит, базовые слова)",
    ALEF: "начальный (Алеф)",
    ALEF_PLUS: "начальный+ (Алеф+)",
    BET: "средний (Бет)",
    GIMEL: "средний+ (Гимель)",
  }
  const levelDesc = levelLabels[input.level] ?? input.level

  try {
    const ai = getAI()
    const response = await ai.messages.create({
      model: MODEL,
      max_tokens: 2000,
      messages: [
        {
          role: "user",
          content: `Ты методист по ивриту. Напиши содержание урока иврита для студентов уровня ${levelDesc}.

Тема урока: "${input.topic}"
Название урока: "${lesson.titleRu}"

Верни JSON-массив блоков содержимого урока. Каждый блок — один из типов:
- {"type": "heading", "text": "..."}
- {"type": "text", "text": "..."}
- {"type": "tip", "text": "..."}  (совет, правило)
- {"type": "example", "he": "...", "transliteration": "...", "ru": "..."}
- {"type": "table", "headers": ["Иврит","Произношение","Перевод"], "rows": [["слово","транслит","перевод"], ...]}

Правила:
- Иврит пиши без огласовок (или с ними если нужно для уровня)
- 4-6 блоков минимум, охватывая теорию + примеры + таблицу слов
- Только JSON-массив, без markdown, без пояснений`,
        },
      ],
    })

    const raw = response.content[0]?.type === "text" ? response.content[0].text : ""
    // Extract JSON array from response
    const match = raw.match(/\[[\s\S]*\]/)
    if (!match) return { success: false as const, error: "Не удалось разобрать ответ AI" }

    const blocks = JSON.parse(match[0])

    // Save to lesson
    await db.lesson.update({
      where: { id: input.lessonId },
      data: { content: blocks as never },
    })
    revalidatePath(`/teacher/lessons/${input.lessonId}`)

    return { success: true as const, blocks }
  } catch (err) {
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

  const lesson = await db.lesson.findUnique({
    where: { id: input.lessonId },
    select: { id: true, titleRu: true, level: true, authorId: true },
  })
  if (!lesson || lesson.authorId !== session.user.id) {
    return { success: false as const, error: "Урок не найден" }
  }

  try {
    const ai = getAI()
    const response = await ai.messages.create({
      model: MODEL,
      max_tokens: 3000,
      messages: [
        {
          role: "user",
          content: `Ты методист по ивриту. Создай ${input.count} упражнений для урока "${lesson.titleRu}" (уровень ${input.level}) по теме: "${input.topic}".

Верни JSON-массив упражнений. Каждое упражнение:
{
  "type": "SINGLE_CHOICE",
  "titleRu": "Название упражнения",
  "instructions": "Инструкция на русском",
  "content": {
    "question": "Вопрос (может быть на иврите)",
    "options": ["вариант1", "вариант2", "вариант3", "вариант4"]
  },
  "correctAnswer": {"answer": "правильный вариант из options"},
  "explanation": "Объяснение правильного ответа"
}

Используй только тип SINGLE_CHOICE. Вопросы — разнообразные: перевод с иврита на русский, с русского на иврит, грамматика, выбор правильной формы. Только JSON-массив без пояснений.`,
        },
      ],
    })

    const raw = response.content[0]?.type === "text" ? response.content[0].text : ""
    const match = raw.match(/\[[\s\S]*\]/)
    if (!match) return { success: false as const, error: "Не удалось разобрать ответ AI" }

    const exercises = JSON.parse(match[0]) as Array<{
      type: string
      titleRu: string
      instructions: string
      content: { question: string; options: string[] }
      correctAnswer: { answer: string }
      explanation?: string
    }>

    // Get current max sortOrder
    const maxOrder = await db.exercise.findFirst({
      where: { lessonId: input.lessonId },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    })
    let sortOrder = (maxOrder?.sortOrder ?? -1) + 1

    const created = await db.$transaction(
      exercises.map((ex) =>
        db.exercise.create({
          data: {
            lessonId: input.lessonId,
            type: "SINGLE_CHOICE",
            level: input.level as never,
            titleRu: ex.titleRu,
            instructions: ex.instructions,
            content: ex.content as never,
            correctAnswer: ex.correctAnswer as never,
            explanation: ex.explanation,
            sortOrder: sortOrder++,
            isActive: true,
          },
        })
      )
    )

    revalidatePath(`/teacher/lessons/${input.lessonId}`)
    return { success: true as const, count: created.length }
  } catch (err) {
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

  const lesson = await db.lesson.findUnique({
    where: { id: input.lessonId },
    select: { id: true, titleRu: true, level: true, authorId: true },
  })
  if (!lesson || lesson.authorId !== session.user.id) {
    return { success: false as const, error: "Урок не найден" }
  }

  try {
    const ai = getAI()
    const response = await ai.messages.create({
      model: MODEL,
      max_tokens: 2500,
      messages: [
        {
          role: "user",
          content: `Ты методист по ивриту. Создай ${input.count} словарных карточек для урока "${lesson.titleRu}" (уровень ${input.level}) по теме: "${input.topic}".

Верни JSON-массив карточек:
{
  "wordHe": "слово на иврите",
  "wordHeVowels": "слово с огласовками (если уместно)",
  "translationRu": "перевод на русский",
  "partOfSpeech": "сущ./глаг./прил./нар./предл.",
  "exampleHe": "пример предложения на иврите",
  "exampleRu": "перевод примера"
}

Только JSON-массив без пояснений.`,
        },
      ],
    })

    const raw = response.content[0]?.type === "text" ? response.content[0].text : ""
    const match = raw.match(/\[[\s\S]*\]/)
    if (!match) return { success: false as const, error: "Не удалось разобрать ответ AI" }

    const cards = JSON.parse(match[0]) as Array<{
      wordHe: string
      wordHeVowels?: string
      translationRu: string
      partOfSpeech?: string
      exampleHe?: string
      exampleRu?: string
    }>

    const created = await db.$transaction(
      cards.map((card) =>
        db.flashcard.create({
          data: {
            lessonId: input.lessonId,
            wordHe: card.wordHe,
            wordHeVowels: card.wordHeVowels ?? null,
            translationRu: card.translationRu,
            partOfSpeech: card.partOfSpeech ?? null,
            exampleHe: card.exampleHe ?? null,
            exampleRu: card.exampleRu ?? null,
            level: input.level as never,
            isActive: true,
          },
        })
      )
    )

    revalidatePath(`/teacher/lessons/${input.lessonId}`)
    return { success: true as const, count: created.length }
  } catch (err) {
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
