export const dynamic = "force-dynamic"

import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { publicContent, toYaelTestData } from "@/server/services/yael"
import { YaelExam, type Saved } from "@/components/yael/YaelExam"

export const metadata = { title: "Тренировочный экзамен YAEL" }

export default async function YaelExamPage({ params }: { params: Promise<{ testId: string }> }) {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const { testId } = await params
  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id }, select: { id: true, yaelPrep: true } })
  if (!student?.yaelPrep) redirect("/student/yael")

  // Only the student's unfinished exam can be opened: a new one starts from the YAEL page,
  // and an unfinished one never turns into another test
  const open = await db.yaelAttempt.findFirst({ where: { studentId: student.id, finishedAt: null }, select: { testId: true, progress: true } })
  if (!open) redirect("/student/yael")
  if (open.testId !== testId) redirect(`/student/yael/${open.testId}`)

  const row = await db.yaelTest.findUnique({ where: { id: testId } })
  if (!row) notFound()
  const t = toYaelTestData(row)
  // Right answers stay on the server until the exam is handed in
  return <YaelExam title={t.title} content={publicContent(t.content)} saved={(open.progress as Saved | null) ?? null} />
}
