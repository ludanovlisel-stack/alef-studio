import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { spendAi } from "@/server/services/ai-quota"

export async function POST(req: NextRequest) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  { const over = await spendAi(); if (over) return NextResponse.json({ error: over }, { status: 429 }) }

  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 503 })
  }

  const { topic, level, count = 10, fromText } = await req.json()

  const prompt = fromText
    ? `Извлеки ${count} ключевых слов из текста ниже и создай флэш-карточки для уровня ${level}.\n\nТекст:\n${fromText}`
    : `Создай ${count} флэш-карточек иврит–русский по теме "${topic}" для уровня ${level}.`

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: "Ты эксперт по ивриту. Создавай флэш-карточки с огласовками (никуд) и примерами.",
        },
        {
          role: "user",
          content: `${prompt}

Верни JSON:
{
  "flashcards": [
    {
      "wordHe": "слово без огласовок",
      "wordHeVowels": "слово с огласовками",
      "translationRu": "перевод",
      "partOfSpeech": "сущ|гл|прил|нар|предл|союз|мест",
      "exampleHe": "пример на иврите с огласовками",
      "exampleRu": "перевод примера"
    }
  ]
}

Только JSON.`,
        },
      ],
    }),
  })

  if (!response.ok) {
    const err = await response.text()
    return NextResponse.json({ error: err }, { status: response.status })
  }

  const data = await response.json()
  const content = data.choices?.[0]?.message?.content ?? "{}"

  try {
    return NextResponse.json(JSON.parse(content))
  } catch {
    return NextResponse.json({ error: "Invalid JSON from AI", raw: content }, { status: 500 })
  }
}
