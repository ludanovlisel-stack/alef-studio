export const maxDuration = 300

import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { getAI } from "@/lib/ai"
import { revalidatePath } from "next/cache"

const MODEL = "claude-sonnet-5-5"
const MODEL_FAST = "claude-haiku-5-5"

// ── JSON utilities (mirrors ai.ts) ───────────────────────────────────────────

const VALID_JSON_ESCAPES = new Set(['"', '\\', '/', 'b', 'f', 'n', 'r', 't', 'u'])
function sanitizeJsonString(s: string): string {
  let out = ""
  let inStr = false
  let esc = false
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    const cp = s.codePointAt(i) ?? 0
    if (esc) {
      if (inStr && !VALID_JSON_ESCAPES.has(ch)) out += "\\"
      out += ch; esc = false; continue
    }
    if (ch === "\\") { out += ch; esc = true; continue }
    if (ch === '"') {
      if (!inStr) { inStr = true; out += '"'; continue }
      let j = i + 1
      while (j < s.length && (s[j] === ' ' || s[j] === '\t' || s[j] === '\n' || s[j] === '\r')) j++
      const next = j < s.length ? s[j] : ""
      if (next === "," || next === "}" || next === "]" || next === ":" || next === "") {
        inStr = false; out += '"'
      } else {
        out += '\\"'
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
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
  const mdMatch = cleaned.match(/```(?:json)?\s*(\[[\s\S]*?\])\s*```/)
  if (mdMatch) {
    try { return JSON.parse(sanitizeJsonString(mdMatch[1])) as unknown[] } catch {}
  }
  const start = cleaned.indexOf("[")
  if (start === -1) throw new Error(`Не удалось разобрать ответ AI. Ответ: ${raw.slice(0, 300)}`)
  const candidate = sanitizeJsonString(cleaned.slice(start))
  let diagCtx = ""
  const endIdx = candidate.lastIndexOf("]")
  if (endIdx !== -1) {
    let json = candidate.slice(0, endIdx + 1)
    for (let attempt = 0; attempt < 8; attempt++) {
      try { return JSON.parse(json) as unknown[] } catch (e) {
        const msg = e instanceof Error ? e.message : ""
        const posMatch = msg.match(/position (\d+)/)
        if (posMatch) {
          const pos = parseInt(posMatch[1])
          if (attempt === 0) {
            const lo = Math.max(0, pos - 40), hi = Math.min(json.length, pos + 40)
            diagCtx = ` [pos ${pos}: "${json.slice(lo, hi).replace(/[\n\r]/g, "↵")}"]`
          }
          if (/Expected ','/.test(msg) && pos < json.length) {
            json = json.slice(0, pos) + "," + json.slice(pos)
            continue
          }
        }
        break
      }
    }
  }
  const lastBrace = candidate.lastIndexOf("}")
  if (lastBrace !== -1) {
    try { return JSON.parse(candidate.slice(0, lastBrace + 1) + "]") as unknown[] } catch {}
  }
  throw new Error(`Не удалось разобрать ответ AI.${diagCtx} Ответ: ${raw.slice(0, 100)}`)
}

function blocksToTiptap(blocks: unknown[]): object {
  const content: object[] = []
  for (const block of blocks) {
    const b = block as Record<string, unknown>
    if (b.type === "heading") {
      content.push({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: String(b.text ?? "") }] })
    } else if (b.type === "text") {
      const lines = String(b.text ?? "").split(/\n+/).filter(Boolean)
      for (const line of lines) {
        content.push({ type: "paragraph", content: [{ type: "text", text: line }] })
      }
    } else if (b.type === "tip") {
      content.push({ type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: String(b.text ?? "") }] }] })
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
        content.push({ type: "paragraph", content: [{ type: "text", text: headers.join("   |   "), marks: [{ type: "bold" }] }] })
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

// ── Route handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY not configured" }, { status: 503 })
  }

  const { lessonId, topic, level, exCount = 8, fcCount = 15, materialContext } = await req.json() as {
    lessonId: string
    topic: string
    level: string
    exCount?: number
    fcCount?: number
    materialContext?: string
  }

  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    select: { id: true, titleRu: true, level: true, authorId: true },
  })
  if (!lesson || lesson.authorId !== session.user.id) {
    return NextResponse.json({ error: "Урок не найден" }, { status: 404 })
  }

  const levelLabels: Record<string, string> = {
    ZERO: "нулевой (алфавит, базовые слова)",
    ALEF: "начальный (Алеф)",
    ALEF_PLUS: "начальный+ (Алеф+)",
    BET: "средний (Бет)",
    GIMEL: "средний+ (Гимель)",
    DALET: "продвинутый (Далет)",
  }
  const levelDesc = levelLabels[level] ?? level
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
        const ai = getAI()

        // ── Step 1: Content ──────────────────────────────────────────
        send({ type: "status", step: 1, text: "Генерирую содержание урока..." })

        const contentStream = await ai.messages.create({
          model: MODEL,
          max_tokens: 4000,
          stream: true,
          messages: [{
            role: "user",
            content: `Ты опытный методист по ивриту. Напиши содержание урока для уровня ${levelDesc}.
Тема: "${topic}"
Название урока: "${lesson.titleRu}"${contextBlock}

Верни JSON-массив из 12–15 блоков. Типы:
- {"type":"heading","text":"..."}
- {"type":"text","text":"..."}
- {"type":"tip","text":"..."}
- {"type":"example","he":"...","transliteration":"...","ru":"..."}
- {"type":"table","headers":["Иврит","Произношение","Перевод"],"rows":[...]}

Структура: 1) Заголовок+вводный текст, 2) Словарь (таблица 8+ слов), 3) Произношение+примеры, 4) Грамматика, 5) Мини-диалог, 6) Итог+советы.
Иврит с огласовками для ZERO/ALEF. Ответ: только JSON от [ до ].`,
          }],
        })

        let contentText = ""
        let lastPing = Date.now()
        for await (const event of contentStream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            contentText += event.delta.text
            const now = Date.now()
            if (now - lastPing > 2000) {
              send({ type: "progress", step: 1 })
              lastPing = now
            }
          }
        }

        const blocks = extractJsonArray(contentText)
        const tiptapContent = blocksToTiptap(blocks)
        await db.lesson.update({ where: { id: lessonId }, data: { content: tiptapContent as never } })
        send({ type: "step_done", step: 1, blocksCount: blocks.length })

        // ── Step 2: Exercises ────────────────────────────────────────
        send({ type: "status", step: 2, text: "Создаю упражнения..." })

        const exStream = await ai.messages.create({
          model: MODEL_FAST,
          max_tokens: 4096,
          stream: true,
          messages: [{
            role: "user",
            content: `Методист по ивриту. Создай ${exCount} упражнений для урока "${lesson.titleRu}" (уровень ${level}) по теме "${topic}".${contextBlock}

Верни JSON-массив. Каждое упражнение:
{"type":"SINGLE_CHOICE","titleRu":"...","instructions":"Инструкция на русском","content":{"question":"Вопрос","options":["вар1","вар2","вар3","вар4"]},"correctAnswer":{"answer":"правильный вар"},"explanation":"Объяснение"}

Разнообразие: перевод иврит→русский, русский→иврит, грамматика, выбор формы. Ответ: только JSON от [ до ].`,
          }],
        })

        let exText = ""
        lastPing = Date.now()
        for await (const event of exStream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            exText += event.delta.text
            const now = Date.now()
            if (now - lastPing > 2000) {
              send({ type: "progress", step: 2 })
              lastPing = now
            }
          }
        }

        const exercises = extractJsonArray(exText) as Array<{
          type: string; titleRu: string; instructions: string
          content: { question: string; options: string[] }
          correctAnswer: { answer: string }; explanation?: string
        }>

        const maxOrder = await db.exercise.findFirst({
          where: { lessonId },
          orderBy: { sortOrder: "desc" },
          select: { sortOrder: true },
        })
        const sortOrder = (maxOrder?.sortOrder ?? -1) + 1

        const createdExercises = await db.exercise.createMany({
          data: exercises.map((ex, i) => ({
            lessonId,
            type: "SINGLE_CHOICE",
            level: level as never,
            titleRu: ex.titleRu,
            instructions: ex.instructions,
            content: ex.content as never,
            correctAnswer: ex.correctAnswer as never,
            explanation: ex.explanation,
            sortOrder: sortOrder + i,
            isActive: true,
          })),
        })
        send({ type: "step_done", step: 2, count: createdExercises.count })

        // ── Step 3: Flashcards ───────────────────────────────────────
        send({ type: "status", step: 3, text: "Создаю словарные карточки..." })

        const fcStream = await ai.messages.create({
          model: MODEL_FAST,
          max_tokens: 3000,
          stream: true,
          messages: [{
            role: "user",
            content: `Методист по ивриту. Создай ${fcCount} словарных карточек для урока "${lesson.titleRu}" (уровень ${level}) по теме "${topic}".${contextBlock}

Верни JSON-массив: {"wordHe":"...","wordHeVowels":"...","translationRu":"...","partOfSpeech":"сущ./глаг./прил./нар.","exampleHe":"...","exampleRu":"..."}
Ответ: только JSON от [ до ].`,
          }],
        })

        let fcText = ""
        lastPing = Date.now()
        for await (const event of fcStream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            fcText += event.delta.text
            const now = Date.now()
            if (now - lastPing > 2000) {
              send({ type: "progress", step: 3 })
              lastPing = now
            }
          }
        }

        const cards = extractJsonArray(fcText) as Array<{
          wordHe: string; wordHeVowels?: string; translationRu: string
          partOfSpeech?: string; exampleHe?: string; exampleRu?: string
        }>

        const createdCards = await db.flashcard.createMany({
          data: cards.map((card) => ({
            lessonId,
            wordHe: card.wordHe,
            wordHeVowels: card.wordHeVowels ?? null,
            translationRu: card.translationRu,
            partOfSpeech: card.partOfSpeech ?? null,
            exampleHe: card.exampleHe ?? null,
            exampleRu: card.exampleRu ?? null,
            level: level as never,
            isActive: true,
          })),
        })

        revalidatePath(`/teacher/lessons/${lessonId}`)
        send({
          type: "done",
          blocksCount: blocks.length,
          exercisesCount: createdExercises.count,
          flashcardsCount: createdCards.count,
        })
      } catch (err) {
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
