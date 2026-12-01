import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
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
  const session = await auth()
  if (session?.user?.role !== "TEACHER") {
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

  const stream = await client.messages.create({
    model: MODEL,
    max_tokens: 2000,
    system,
    messages,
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
      } catch {
        // stream ended or errored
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
