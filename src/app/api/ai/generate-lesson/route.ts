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

  const { level, topic, durationMinutes = 60, includeExercises = true } = await req.json()

  const prompt = `Создай план урока иврита для уровня ${level} по теме: "${topic}".
Длительность: ${durationMinutes} минут.
${includeExercises ? "Включи 3–5 упражнений разных типов." : ""}

Верни JSON в формате:
{
  "titleRu": "...",
  "titleHe": "...",
  "descriptionRu": "...",
  "objectives": ["цель 1", "цель 2"],
  "vocabulary": [
    {"wordHe": "...", "wordHeVowels": "...", "translationRu": "...", "exampleHe": "...", "exampleRu": "..."}
  ],
  "grammar": "...",
  "exercises": [
    {"type": "TRANSLATE_TO_RU|TRANSLATE_TO_HE|FILL_BLANK|MATCH|MULTIPLE_CHOICE", "instruction": "...", "content": {}}
  ],
  "teacherNotes": "..."
}

Только JSON, без пояснений.`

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
        { role: "system", content: "Ты эксперт по преподаванию иврита. Генерируй структурированные планы уроков." },
        { role: "user", content: prompt },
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
