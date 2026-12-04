// TEMPORARY preview of practice and flashcards for local design work. Delete before merge.
export const dynamic = "force-dynamic"

import { notFound } from "next/navigation"
import { db } from "@/server/db"
import { AppShell } from "@/components/layout/AppShell"
import { PracticeTiles } from "@/components/student/PracticeTiles"
import { FlashcardStudyClient } from "@/components/student/FlashcardStudyClient"

export default async function DevPractice({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound()
  const { page } = await searchParams
  if (page === "cards") {
    const cards = await db.flashcard.findMany({ where: { isActive: true }, take: 6, orderBy: { createdAt: "asc" } })
    return (
      <AppShell role="student" displayName="Демо">
        <div className="mx-auto max-w-2xl p-7">
          <h1 className="mb-6 text-[44px] text-lx-text">Личный словарь</h1>
          <FlashcardStudyClient noSave cards={cards.map((f) => ({ ...f, progress: null }))} />
        </div>
      </AppShell>
    )
  }
  return (
    <AppShell role="student" displayName="Демо">
      <PracticeTiles wordsCount={42} homeworkOpen={1} readingCount={5} />
    </AppShell>
  )
}
