"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { getAI } from "@/lib/ai"
import { revalidatePath } from "next/cache"

const MODEL = "claude-sonnet-5-5"

// Convert AI custom blocks → TipTap ProseMirror JSON
function blocksToTiptap(blocks: unknown[]): object {
  const content: object[] = []

  for (const block of blocks) {
    const b = block as Record<string, unknown>

    if (b.type === "heading") {
      content.push({
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: String(b.text ?? "") }],
      })
    } else if (b.type === "text") {
      // Split by newlines into separate paragraphs
      const lines = String(b.text ?? "").split(/\n+/).filter(Boolean)
      for (const line of lines) {
        content.push({ type: "paragraph", content: [{ type: "text", text: line }] })
      }
    } else if (b.type === "tip") {
      content.push({
        type: "blockquote",
        content: [{ type: "paragraph", content: [{ type: "text", text: String(b.text ?? "") }] }],
      })
    } else if (b.type === "example") {
      const parts: object[] = []
      if (b.he) parts.push({ type: "text", text: String(b.he), marks: [{ type: "bold" }] })
      if (b.transliteration) parts.push({ type: "text", text: ` [${b.transliteration}]` })
      if (b.ru) parts.push({ type: "text", text: ` — ${b.ru}` })
      if (parts.length) content.push({ type: "paragraph", content: parts })
    } else if (b.type === "table") {
      const headers = (b.headers as string[]) ?? []
      const rows = (b.rows as string[][]) ?? []
      if (headers.length) {
        content.push({
          type: "paragraph",
          content: [{ type: "text", text: headers.join("   |   "), marks: [{ type: "bold" }] }],
        })
      }
      const items = rows.map((row) => ({
        type: "listItem",
        content: [{ type: "paragraph", content: [{ type: "text", text: (row as string[]).join("   |   ") }] }],
      }))
      if (items.length) content.push({ type: "bulletList", content: items })
    }
  }

  if (!content.length) content.push({ type: "paragraph" })
  return { type: "doc", content }
}

function extractJsonArray(raw: string): unknown[] {
  // Strip markdown code blocks
  const mdMatch = raw.match(/```(?:json)?\s*(\[[\s\S]*?\])\s*```/)
  if (mdMatch) {
    try { return JSON.parse(mdMatch[1]) as unknown[] } catch {}
  }
  // Find first [ … ] spanning the whole array (greedy)
  const arrMatch = raw.match(/\[[\s\S]*\]/)
  if (arrMatch) {
    return JSON.parse(arrMatch[0]) as unknown[]
  }
  throw new Error(`Не удалось разобрать ответ AI. Ответ: ${raw.slice(0, 300)}`)
}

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
      max_tokens: 8096,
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
- Ровно 5 блоков: 1 heading, 1 text, 1 tip, 1 example, 1 table (не больше 8 строк)
- Ответ начинается с символа [ и заканчивается символом ]. Никакого текста до или после.`,
        },
      ],
    })

    const textBlock = response.content.find((c) => c.type === "text")
    if (!textBlock || textBlock.type !== "text") {
      return { success: false as const, error: `AI вернул неожиданный ответ: ${JSON.stringify(response.content).slice(0, 300)}` }
    }
    const raw = textBlock.text
    const blocks = extractJsonArray(raw)
    const tiptapContent = blocksToTiptap(blocks)

    // Save to lesson in TipTap ProseMirror format
    await db.lesson.update({
      where: { id: input.lessonId },
      data: { content: tiptapContent as never },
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
      max_tokens: 4096,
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

Используй только тип SINGLE_CHOICE. Вопросы — разнообразные: перевод с иврита на русский, с русского на иврит, грамматика, выбор правильной формы. Ответ начинается с [ и заканчивается ]. Никакого текста до или после.`,
        },
      ],
    })

    const tb2 = response.content.find((c) => c.type === "text")
    const raw = tb2?.type === "text" ? tb2.text : ""

    const exercises = extractJsonArray(raw) as Array<{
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
      max_tokens: 4096,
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

Ответ начинается с [ и заканчивается ]. Никакого текста до или после.`,
        },
      ],
    })

    const tb3 = response.content.find((c) => c.type === "text")
    const raw = tb3?.type === "text" ? tb3.text : ""
    const cards = extractJsonArray(raw) as Array<{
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
