export const dynamic = "force-dynamic"

import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { currentTeacherId } from "@/server/services/demo"
import { normalizeYael } from "@/lib/yael"
import { YaelReview } from "@/components/yael/YaelReview"
import { EssayGradeForm } from "@/components/yael/YaelTeacherControls"

export const metadata = { title: "Попытка YAEL" }

export default async function TeacherYaelAttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const { id } = await params
  const a = await db.yaelAttempt.findFirst({ where: { id, student: { teacherId: (await currentTeacherId()) ?? "-" } }, include: { test: true, student: { select: { firstName: true, lastName: true } } } })
  if (!a) notFound()
  return (
    <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8 sm:py-8">
      <Link href="/teacher/yael" className="text-small font-medium text-ink-2 underline underline-offset-2">← YAEL / YAELNET</Link>
      <p className="mt-3 text-small font-medium text-ink">{a.student.firstName} {a.student.lastName}</p>
      {a.essayText && <EssayGradeForm attemptId={a.id} score={a.essayScore} feedback={a.essayFeedback} />}
      <YaelReview
        title={a.test.title}
        content={normalizeYael(a.test.content)}
        answers={a.answers as Record<string, number>}
        estimate={a.estimate}
        essayText={a.essayText}
        essayScore={a.essayScore}
        essayFeedback={a.essayFeedback}
        reviewed={!!a.reviewedAt}
        createdAt={a.createdAt.toISOString()}
      />
    </div>
  )
}
