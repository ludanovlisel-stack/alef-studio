// Edge runtime is deprecated in Next.js 16; route runs as Node.js serverless.
// Vercel Hobby cap is 10s — we self-abort the Anthropic stream at 8s so the
// function always finishes cleanly before Vercel kills it hard.
export const maxDuration = 10

import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import Anthropic from "@anthropic-ai/sdk"
import { spendAi } from "@/server/services/ai-quota"

const MODEL = "claude-haiku-5-5"

const HEBREW_TUTOR_SYSTEM = `Ты — ИИ-ассистент для преподавателя иврита. Помогаешь создавать учебные материалы, объяснять грамматику, генерировать упражнения и отвечать на вопросы по методике преподавания.

Правила:
- Отвечай на русском языке, если явно не попросили иначе
- Иврит пиши с огласовками (никуд) когда это учебный контекст
- Уровни: ZERO (абсолютный ноль) → ALEF → ALEF_PLUS → BET → GIMEL → DALET → HE. YAEL/YAELNET — это экзамен, а не уровень
- Будь кратким и точным
- Для примеров иврита используй транслитерацию в скобках`

const MAX_MESSAGES = 40
const MAX_TEXT_CHARS = 40_000
const MAX_IMAGES = 4
const MAX_IMAGE_BASE64 = 7_000_000 // about 5 MB
const MAX_CONTEXT_CHARS = 4_000

type RawMessage = { role: string; content: unknown }

/** The latest messages that fit the caps: text cut to the total budget, at most a few pictures, nothing oversized */
function capConversation(raw: unknown): RawMessage[] {
  if (!Array.isArray(raw)) return []
  let textLeft = MAX_TEXT_CHARS
  let imagesLeft = MAX_IMAGES
  const out: RawMessage[] = []
  // Newest first, so the question being asked is always kept
  for (const m of raw.slice(-MAX_MESSAGES).reverse()) {
    if (!m || typeof m !== "object") continue
    const { role, content } = m as RawMessage
    if (role !== "user" && role !== "assistant") continue
    if (typeof content === "string") {
      if (textLeft <= 0) break
      out.push({ role, content: content.slice(0, textLeft) })
      textLeft -= Math.min(content.length, textLeft)
    } else if (Array.isArray(content)) {
      const blocks: unknown[] = []
      for (const b of content as Array<{ type?: string; text?: unknown; source?: { data?: unknown } }>) {
        if (b?.type === "image") {
          const data = b.source?.data
          if (imagesLeft > 0 && typeof data === "string" && data.length <= MAX_IMAGE_BASE64) { blocks.push(b); imagesLeft-- }
        } else if (typeof b?.text === "string" && textLeft > 0) {
          blocks.push({ type: "text", text: b.text.slice(0, textLeft) })
          textLeft -= Math.min(b.text.length, textLeft)
        }
      }
      if (blocks.length) out.push({ role, content: blocks })
    }
  }
  return out.reverse()
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  { const over = await spendAi(); if (over) return NextResponse.json({ error: over }, { status: 429 }) }

  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY not configured" }, { status: 503 })
  }

  // The instructions are always ours: the browser may add a student's context, never replace them.
  // The conversation is capped so one request can't send an unbounded amount of text or pictures.
  const body = (await req.json().catch(() => null)) as { messages?: unknown; studentContext?: unknown } | null
  const studentContext = typeof body?.studentContext === "string" ? body.studentContext.slice(0, MAX_CONTEXT_CHARS) : ""
  const messages = capConversation(body?.messages)
  if (!messages.length) return NextResponse.json({ error: "Пустое сообщение" }, { status: 400 })
  const client = new Anthropic({ apiKey })

  const system = studentContext ? `${HEBREW_TUTOR_SYSTEM}\n\n${studentContext}` : HEBREW_TUTOR_SYSTEM

  // Normalize messages: string content stays as-is, array content (with images) passes through
  type ImageMediaType = "image/jpeg" | "image/png" | "image/gif" | "image/webp"
  type ContentBlock = { type: "text"; text: string } | { type: "image"; source: { type: "base64"; media_type: ImageMediaType; data: string } }
  type ApiMessage = { role: "user" | "assistant"; content: string | ContentBlock[] }

  function normalizeMediaType(mt: string): ImageMediaType {
    if (mt === "image/png") return "image/png"
    if (mt === "image/gif") return "image/gif"
    if (mt === "image/webp") return "image/webp"
    return "image/jpeg"
  }

  const normalizedMessages: ApiMessage[] = (messages as Array<{ role: string; content: unknown }>)
    .map((m): ApiMessage | null => {
      if (Array.isArray(m.content)) {
        const blocks = (m.content as Array<{ type: string; text?: string; source?: { type: string; media_type: string; data: string } }>)
          .filter((block) => block.type !== "image" || (block.source?.data ?? "").length > 0)
          .map((block): ContentBlock => {
            if (block.type === "image" && block.source) {
              return { type: "image", source: { type: "base64", media_type: normalizeMediaType(block.source.media_type), data: block.source.data } }
            }
            return { type: "text", text: block.text ?? "" }
          })
        const textOnly = blocks.filter((b) => b.type === "text").map((b) => (b as { type: "text"; text: string }).text).join("").trim()
        if (blocks.length === 0) return null
        if (blocks.every((b) => b.type === "text") && !textOnly) return null
        return { role: m.role as "user" | "assistant", content: blocks }
      }
      const text = (m.content as string) ?? ""
      if (!text.trim()) return null
      return { role: m.role as "user" | "assistant", content: text }
    })
    .filter((m): m is ApiMessage => m !== null)

  // Anthropic requires strict user/assistant alternation — deduplicate consecutive same-role msgs
  const dedupedMessages: ApiMessage[] = []
  for (const msg of normalizedMessages) {
    const last = dedupedMessages[dedupedMessages.length - 1]
    if (last && last.role === msg.role) {
      // Merge: append text content to the previous message
      const prevText = typeof last.content === "string" ? last.content : last.content.map((b) => (b as { type: "text"; text?: string }).text ?? "").join(" ")
      const curText = typeof msg.content === "string" ? msg.content : msg.content.map((b) => (b as { type: "text"; text?: string }).text ?? "").join(" ")
      dedupedMessages[dedupedMessages.length - 1] = { role: last.role, content: `${prevText}\n${curText}`.trim() }
    } else {
      dedupedMessages.push(msg)
    }
  }
  // Must start with user message
  if (dedupedMessages[0]?.role !== "user") dedupedMessages.shift()

  const stream = await client.messages.create({
    model: MODEL,
    max_tokens: 3000,
    system,
    messages: dedupedMessages,
    stream: true,
  })

  const encoder = new TextEncoder()
  const readable = new ReadableStream({
    async start(controller) {
      const enqueue = (chunk: string) => {
        try { controller.enqueue(encoder.encode(chunk)) } catch { /* closed */ }
      }

      // Keep-alive pings every 2s so the connection doesn't look idle.
      let heartbeat: ReturnType<typeof setInterval> | null = setInterval(() => {
        enqueue(": ping\n\n")
      }, 2000)

      // Self-abort at 8s so we always finish before Vercel's 10s hard kill.
      // This gives the user a clean partial answer instead of a broken stream.
      let timedOut = false
      const budgetTimer = setTimeout(() => { timedOut = true }, 8000)

      try {
        for await (const event of stream) {
          if (timedOut) {
            enqueue(`data: ${JSON.stringify({ text: "\n\n*(ответ сокращён — превышен лимит времени)*" })}\n\n`)
            break
          }
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            enqueue(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`)
          }
        }
        enqueue("data: [DONE]\n\n")
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Ошибка ИИ"
        enqueue(`data: ${JSON.stringify({ error: msg })}\n\n`)
      } finally {
        clearTimeout(budgetTimer)
        if (heartbeat) { clearInterval(heartbeat); heartbeat = null }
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
