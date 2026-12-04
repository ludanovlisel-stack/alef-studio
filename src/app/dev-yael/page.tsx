export const dynamic = "force-dynamic"
import { notFound } from "next/navigation"
import { db } from "@/server/db"
import { publicContent, toYaelTestData } from "@/server/services/yael"
import { normalizeYael } from "@/lib/yael"
import { YaelExam } from "@/components/yael/YaelExam"
import { YaelReview } from "@/components/yael/YaelReview"
import { AppShell } from "@/components/layout/AppShell"

/** Temporary preview of the student's YAEL exam and review (delete before merge) */
export default async function DevYael({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound()
  const { view } = await searchParams
  if (view === "review") {
    const a = await db.yaelAttempt.findFirst({ where: { finishedAt: { not: null } }, include: { test: true } })
    if (!a) return <p>Нет сданных экзаменов</p>
    return (
      <AppShell role="student" displayName="Демо">
        <div className="mx-auto max-w-4xl px-5 py-8">
          <YaelReview title={a.test.title} content={normalizeYael(a.test.content)} answers={a.answers as Record<string, number>} estimate={a.estimate}
            essayText={a.essayText} essayScore={a.essayScore} essayFeedback={a.essayFeedback} reviewed={!!a.reviewedAt} createdAt={a.createdAt.toISOString()} />
        </div>
      </AppShell>
    )
  }
  const row = await db.yaelTest.findFirst({ orderBy: { createdAt: "asc" } })
  if (!row) return <p>Нет тестов</p>
  const t = toYaelTestData(row)
  return <AppShell role="student" displayName="Демо"><YaelExam title={t.title} content={publicContent(t.content)} saved={null} /></AppShell>
}
