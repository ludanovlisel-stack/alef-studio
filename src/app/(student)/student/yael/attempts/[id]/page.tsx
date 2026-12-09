export const dynamic = "force-dynamic"

import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { normalizeYael } from "@/lib/yael"
import { YaelReview } from "@/components/yael/YaelReview"

export const metadata = { title: "Результат экзамена YAEL" }

export default async function YaelAttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const { id } = await params
  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id }, select: { id: true } })
  const attempt = await db.yaelAttempt.findUnique({ where: { id }, include: { test: true } })
  // A student only sees their own attempts
  if (!attempt || !student || attempt.studentId !== student.id) notFound()
  // The review shows the right answers: only after the exam is handed in
  if (!attempt.finishedAt) redirect(`/student/yael/${attempt.testId}`)
  return (
    <div className="mx-auto max-w-4xl px-5 py-8">
      <Link href="/student/yael" className="ds-press lx-btn-ghost inline-flex h-11 items-center rounded-full px-4 text-small font-medium">← Все экзамены</Link>
      <YaelReview
        title={attempt.test.title}
        content={normalizeYael(attempt.test.content)}
        answers={attempt.answers as Record<string, number>}
        estimate={attempt.estimate}
        essayText={attempt.essayText}
        essayScore={attempt.essayScore}
        essayFeedback={attempt.essayFeedback}
        reviewed={!!attempt.reviewedAt}
        createdAt={attempt.createdAt.toISOString()}
      />
    </div>
  )
}
