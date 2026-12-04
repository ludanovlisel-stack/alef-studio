// TEMPORARY preview of practice and flashcards for local design work. Delete before merge.
export const dynamic = "force-dynamic"

import { notFound } from "next/navigation"
import { db } from "@/server/db"
import { AppShell } from "@/components/layout/AppShell"
import { PracticeTiles } from "@/components/student/PracticeTiles"
import { FlashcardStudyClient } from "@/components/student/FlashcardStudyClient"
import { PracticeSession } from "@/components/student/PracticeSession"
import { buildPracticeSession, isPracticeSection } from "@/lib/practice"
import { getPracticeData } from "@/server/services/practice"

export default async function DevPractice({ searchParams }: { searchParams: Promise<{ page?: string; section?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound()
  const { page, section } = await searchParams
  if (page === "session" && section && isPracticeSection(section) && section !== "homework") {
    const s = await db.studentProfile.findFirst({
      where: { isKid: false, archivedAt: null, lessonAssignments: { some: {} } },
      orderBy: [{ teacher: { isDemo: "desc" } }, { lessonAssignments: { _count: "desc" } }],
      select: { userId: true },
    })
    const data = s ? await getPracticeData(s.userId) : null
    if (!data) return <p>Нет данных</p>
    const tasks = buildPracticeSession(section, data.words, data.exercises, data.own[section], data.auto[section])
    return <AppShell role="student" displayName="Демо"><PracticeSession section={section} tasks={tasks} /></AppShell>
  }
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
