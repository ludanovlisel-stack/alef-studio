export const runtime = "edge"

import { NextRequest, NextResponse } from "next/server"
import { getToken } from "next-auth/jwt"
import Anthropic from "@anthropic-ai/sdk"

const MODEL = "claude-haiku-5-5"

const HEBREW_TUTOR_SYSTEM = `Ты — ИИ-ассистент для преподавателя иврита. Помогаешь создавать учебные материалы, объяснять грамматику, генерировать упражнения и отвечать на вопросы по методике преподавания.

Правила:
- Отвечай на русском языке, если явно не попросили иначе
- Иврит пиши с огласовками (никуд) когда это учебный контекст
- Уровни: ZERO (абсолютный ноль) → ALEF → ALEF_PLUS → BET → GIMEL → DALET → HE → YAEL
- Будь кратким и точным
- Для примеров иврита используй транслитерацию в скобках`

export async function POST(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET! })
  if (!token || token.role !== "TEACHER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY not configured" }, { status: 503 })
  }

  const { messages, systemPrompt, studentContext } = await req.json()
  const client = new Anthropic({ apiKey })

  const system = systemPrompt
    ?? (studentContext ? `${HEBREW_TUTOR_SYSTEM}\n\n${studentContext}` : HEBREW_TUTOR_SYSTEM)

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
    max_tokens: 1200,
    system,
    messages: dedupedMessages,
    stream: true,
  })

  const encoder = new TextEncoder()
  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            const data = `data: ${JSON.stringify({ text: event.delta.text })}\n\n`
            controller.enqueue(encoder.encode(data))
          }
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"))
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Ошибка ИИ"
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: msg })}\n\n`))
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
