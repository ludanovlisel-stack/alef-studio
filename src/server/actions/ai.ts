"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { getAI } from "@/lib/ai"
import { revalidatePath } from "next/cache"

const MODEL = "claude-sonnet-5-5"
const MODEL_FAST = "claude-haiku-5-5"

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

// Sanitize raw AI JSON output:
// 1. Stray backslashes before non-JSON-escape chars (e.g. \י, \()  → \\char
// 2. Unescaped control chars / U+2028/2029 inside strings            → \n, \r ...
// 3. Unescaped embedded quotes inside string values                  → \"
//    (Claude sometimes writes: "word "שלום" means…" — the inner " breaks parsing)
//    Heuristic: a " inside a string is the CLOSING quote only when followed
//    (after optional whitespace) by , } ] : or end-of-input.
const VALID_JSON_ESCAPES = new Set(['"', '\\', '/', 'b', 'f', 'n', 'r', 't', 'u'])
function sanitizeJsonString(s: string): string {
  let out = ""
  let inStr = false
  let esc = false
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    const cp = s.codePointAt(i) ?? 0
    if (esc) {
      if (inStr && !VALID_JSON_ESCAPES.has(ch)) out += "\\"  // double stray backslash
      out += ch; esc = false; continue
    }
    if (ch === "\\") { out += ch; esc = true; continue }
    if (ch === '"') {
      if (!inStr) { inStr = true; out += '"'; continue }
      // Inside a string — look ahead to decide if this is the closing quote
      let j = i + 1
      while (j < s.length && (s[j] === ' ' || s[j] === '\t' || s[j] === '\n' || s[j] === '\r')) j++
      const next = j < s.length ? s[j] : ""
      if (next === "," || next === "}" || next === "]" || next === ":" || next === "") {
        inStr = false; out += '"'  // legitimate close
      } else {
        out += '\\"'  // embedded quote in content — escape it
      }
      continue
    }
    if (inStr) {
      if (cp === 0x0a) { out += "\\n"; continue }
      if (cp === 0x0d) { out += "\\r"; continue }
      if (cp === 0x09) { out += "\\t"; continue }
      if (cp === 0x2028) { out += "\\u2028"; continue }
      if (cp === 0x2029) { out += "\\u2029"; continue }
      if (cp < 0x20) { out += `\\u${cp.toString(16).padStart(4, "0")}`; continue }
    }
    out += ch
  }
  return out
}

function extractJsonArray(raw: string): unknown[] {
  const cleaned = raw
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")

  const mdMatch = cleaned.match(/```(?:json)?\s*(\[[\s\S]*?\])\s*```/)
  if (mdMatch) {
    try { return JSON.parse(sanitizeJsonString(mdMatch[1])) as unknown[] } catch {}
  }

  const start = cleaned.indexOf("[")
  if (start === -1) throw new Error(`Не удалось разобрать ответ AI. Ответ: ${raw.slice(0, 300)}`)
  const candidate = sanitizeJsonString(cleaned.slice(start))

  // diagnostic context captured from first failure
  let diagCtx = ""

  const endIdx = candidate.lastIndexOf("]")
  if (endIdx !== -1) {
    // Up to 8 attempts: on each "Expected ','" error insert a comma at the error pos
    let json = candidate.slice(0, endIdx + 1)
    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        return JSON.parse(json) as unknown[]
      } catch (e) {
        const msg = e instanceof Error ? e.message : ""
        const posMatch = msg.match(/position (\d+)/)
        if (posMatch) {
          const pos = parseInt(posMatch[1])
          // Capture context from first failure for diagnostics
          if (attempt === 0) {
            const lo = Math.max(0, pos - 40), hi = Math.min(json.length, pos + 40)
            diagCtx = ` [pos ${pos}: "${json.slice(lo, hi).replace(/[\n\r]/g, "↵")}"]`
          }
          // "Expected ',' or ']'/'}'" → missing comma, insert one and retry
          if (/Expected ','/.test(msg) && pos < json.length) {
            json = json.slice(0, pos) + "," + json.slice(pos)
            continue
          }
        }
        break
      }
    }
  }

  // Truncated — repair by keeping only complete objects
  const lastBrace = candidate.lastIndexOf("}")
  if (lastBrace !== -1) {
    try { return JSON.parse(candidate.slice(0, lastBrace + 1) + "]") as unknown[] } catch {}
  }

  throw new Error(`Не удалось разобрать ответ AI.${diagCtx} Ответ: ${raw.slice(0, 100)}`)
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
      max_tokens: 6000,
      messages: [
        {
          role: "user",
          content: `Ты опытный методист по ивриту. Напиши подробное содержание урока для студентов уровня ${levelDesc}.

Тема урока: "${input.topic}"
Название урока: "${lesson.titleRu}"

Верни JSON-массив из 15–20 блоков содержимого. Каждый блок — один из типов:
- {"type": "heading", "text": "..."}
- {"type": "text", "text": "..."}
- {"type": "tip", "text": "..."}  (совет, правило, важное замечание)
- {"type": "example", "he": "...", "transliteration": "...", "ru": "..."}
- {"type": "table", "headers": ["Иврит","Произношение","Перевод"], "rows": [["слово","транслит","перевод"], ...]}

Структура урока (строго выдержи):
1. Заголовок урока (heading)
2. Вводный абзац — о чём урок, зачем нужна тема (text)
3. Раздел «Словарь» (heading) + таблица 10–15 ключевых слов по теме
4. Раздел «Произношение и написание» (heading) + правило (tip) + 3–4 примера (example)
5. Раздел «Грамматика» (heading) + объяснение (text) + правило (tip) + таблица форм/спряжений если уместно
6. Раздел «Диалог / Ситуация» (heading) + мини-диалог из 4–6 реплик (несколько example)
7. Раздел «Полезные фразы» (heading) + 4–6 примеров (example)
8. Раздел «Запомни!» (heading) + 2–3 подсказки (tip)
9. Итоговый абзац — краткое резюме урока (text)

Правила:
- Иврит с огласовками для уровней ZERO/ALEF, без для BET и выше
- Таблицы делай информативными (не менее 8 строк)
- Ответ начинается с [ и заканчивается ]. Никакого текста до или после.`,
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
      model: MODEL_FAST,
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

    const created = await db.exercise.createMany({
      data: exercises.map((ex, i) => ({
        lessonId: input.lessonId,
        type: "SINGLE_CHOICE",
        level: input.level as never,
        titleRu: ex.titleRu,
        instructions: ex.instructions,
        content: ex.content as never,
        correctAnswer: ex.correctAnswer as never,
        explanation: ex.explanation,
        sortOrder: sortOrder + i,
        isActive: true,
      })),
    })

    revalidatePath(`/teacher/lessons/${input.lessonId}`)
    return { success: true as const, count: created.count }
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
      model: MODEL_FAST,
      max_tokens: 3000,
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

    const created = await db.flashcard.createMany({
      data: cards.map((card) => ({
        lessonId: input.lessonId,
        wordHe: card.wordHe,
        wordHeVowels: card.wordHeVowels ?? null,
        translationRu: card.translationRu,
        partOfSpeech: card.partOfSpeech ?? null,
        exampleHe: card.exampleHe ?? null,
        exampleRu: card.exampleRu ?? null,
        level: input.level as never,
        isActive: true,
      })),
    })

    revalidatePath(`/teacher/lessons/${input.lessonId}`)
    return { success: true as const, count: created.count }
  } catch (err) {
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

  const level = input.level ?? "ZERO"
  const exCount = input.exCount ?? 6
  const fcCount = input.fcCount ?? 10

  const conversationText = input.conversation
    .map((m) => `${m.role === "user" ? "Преподаватель" : "ИИ"}: ${m.content}`)
    .join("\n\n")

  let studentContext = ""
  if (input.studentId) {
    const student = await db.studentProfile.findUnique({
      where: { id: input.studentId },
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
      max_tokens: 512,
      messages: [{
        role: "user",
        content: `На основе этой беседы преподавателя с ИИ-ассистентом по ивриту${studentContext ? ` (контекст ученика: ${studentContext.trim()})` : ""} определи:
1. Название урока (краткое, на русском, 3–7 слов)
2. Основная тема урока (1–2 предложения)

Беседа:
${conversationText.slice(0, 3000)}

Верни JSON: {"titleRu": "...", "topic": "..."}
Только JSON, никакого текста до или после.`,
      }],
    })

    const metaText = metaRes.content.find((c) => c.type === "text")
    let titleRu = "Урок из ИИ-беседы"
    let topic = ""
    if (metaText?.type === "text") {
      try {
        const cleaned = metaText.text.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim()
        const meta = JSON.parse(cleaned) as { titleRu?: string; topic?: string }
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
        durationMinutes: 45,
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
    DALET: "продвинутый (Далет)",
  }
  const levelDesc = levelLabels[input.level] ?? input.level
  const exCount = input.exCount ?? 8
  const fcCount = input.fcCount ?? 15

  const contextBlock = input.materialContext
    ? `\n\nДополнительный материал от преподавателя (используй как контекст):\n${input.materialContext.slice(0, 6000)}`
    : ""

  try {
    const ai = getAI()

    // 1. Generate rich lesson content
    const contentRes = await ai.messages.create({
      model: MODEL,
      max_tokens: 6000,
      messages: [{
        role: "user",
        content: `Ты опытный методист по ивриту. Напиши подробное содержание урока для уровня ${levelDesc}.
Тема: "${input.topic}"
Название урока: "${lesson.titleRu}"${contextBlock}

Верни JSON-массив из 15–20 блоков. Типы:
- {"type":"heading","text":"..."}
- {"type":"text","text":"..."}
- {"type":"tip","text":"..."}
- {"type":"example","he":"...","transliteration":"...","ru":"..."}
- {"type":"table","headers":["Иврит","Произношение","Перевод"],"rows":[...]}

Структура: 1) Заголовок+вводный текст, 2) Словарь (таблица 10+ слов), 3) Произношение+примеры, 4) Грамматика+таблица форм, 5) Мини-диалог, 6) Полезные фразы, 7) Итог+советы.
Иврит с огласовками для ZERO/ALEF. Ответ: только JSON от [ до ].`,
      }],
    })

    const contentText = contentRes.content.find(c => c.type === "text")
    const blocks = contentText?.type === "text" ? extractJsonArray(contentText.text) : []
    const tiptapContent = blocksToTiptap(blocks)

    await db.lesson.update({
      where: { id: input.lessonId },
      data: { content: tiptapContent as never },
    })

    // 2. Generate exercises
    const exRes = await ai.messages.create({
      model: MODEL_FAST,
      max_tokens: 4096,
      messages: [{
        role: "user",
        content: `Методист по ивриту. Создай ${exCount} разнообразных упражнений для урока "${lesson.titleRu}" (уровень ${input.level}) по теме "${input.topic}".${contextBlock}

Верни JSON-массив. Каждое упражнение:
{"type":"SINGLE_CHOICE","titleRu":"...","instructions":"Инструкция на русском","content":{"question":"Вопрос","options":["вар1","вар2","вар3","вар4"]},"correctAnswer":{"answer":"правильный вар"},"explanation":"Объяснение"}

Разнообразие: перевод иврит→русский, русский→иврит, грамматика, выбор формы, дополни фразу, диалог. Ответ: только JSON от [ до ].`,
      }],
    })

    const exText = exRes.content.find(c => c.type === "text")
    const exercises = exText?.type === "text"
      ? extractJsonArray(exText.text) as Array<{
          type: string; titleRu: string; instructions: string
          content: { question: string; options: string[] }
          correctAnswer: { answer: string }; explanation?: string
        }>
      : []

    const maxOrder = await db.exercise.findFirst({
      where: { lessonId: input.lessonId },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    })
    let sortOrder = (maxOrder?.sortOrder ?? -1) + 1

    const createdExercises = await db.exercise.createMany({
      data: exercises.map((ex, i) => ({
        lessonId: input.lessonId,
        type: "SINGLE_CHOICE",
        level: input.level as never,
        titleRu: ex.titleRu,
        instructions: ex.instructions,
        content: ex.content as never,
        correctAnswer: ex.correctAnswer as never,
        explanation: ex.explanation,
        sortOrder: sortOrder + i,
        isActive: true,
      })),
    })

    // 3. Generate flashcards
    const fcRes = await ai.messages.create({
      model: MODEL_FAST,
      max_tokens: 3000,
      messages: [{
        role: "user",
        content: `Методист по ивриту. Создай ${fcCount} словарных карточек для урока "${lesson.titleRu}" (уровень ${input.level}) по теме "${input.topic}".${contextBlock}

Верни JSON-массив: {"wordHe":"...","wordHeVowels":"...","translationRu":"...","partOfSpeech":"сущ./глаг./прил./нар.","exampleHe":"...","exampleRu":"..."}

Слова: существительные, глаголы, прилагательные, устойчивые выражения. Ответ: только JSON от [ до ].`,
      }],
    })

    const fcText = fcRes.content.find(c => c.type === "text")
    const cards = fcText?.type === "text"
      ? extractJsonArray(fcText.text) as Array<{
          wordHe: string; wordHeVowels?: string; translationRu: string
          partOfSpeech?: string; exampleHe?: string; exampleRu?: string
        }>
      : []

    await db.flashcard.createMany({
      data: cards.map(card => ({
        lessonId: input.lessonId,
        wordHe: card.wordHe,
        wordHeVowels: card.wordHeVowels ?? null,
        translationRu: card.translationRu,
        partOfSpeech: card.partOfSpeech ?? null,
        exampleHe: card.exampleHe ?? null,
        exampleRu: card.exampleRu ?? null,
        level: input.level as never,
        isActive: true,
      })),
    })

    revalidatePath(`/teacher/lessons/${input.lessonId}`)

    return {
      success: true as const,
      blocksCount: blocks.length,
      exercisesCount: createdExercises.count,
      flashcardsCount: cards.length,
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Ошибка AI"
    return { success: false as const, error: msg }
  }
}
