import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { HebrewLevel } from "@prisma/client"

export async function POST(req: NextRequest) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const { flashcards, level } = await req.json()
  if (!Array.isArray(flashcards) || flashcards.length === 0) {
    return NextResponse.json({ error: "No flashcards" }, { status: 400 })
  }

  const data = flashcards.map((fc: any) => ({
    wordHe: fc.wordHe ?? "",
    wordHeVowels: fc.wordHeVowels ?? null,
    translationRu: fc.translationRu ?? "",
    partOfSpeech: fc.partOfSpeech ?? null,
    exampleHe: fc.exampleHe ?? null,
    exampleRu: fc.exampleRu ?? null,
    level: (level as HebrewLevel) ?? "ALEF",
    tags: [],
  }))

  const result = await db.flashcard.createMany({ data, skipDuplicates: false })

  return NextResponse.json({ count: result.count })
}
