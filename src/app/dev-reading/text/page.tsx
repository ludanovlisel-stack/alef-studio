export const dynamic = "force-dynamic"
import { db } from "@/server/db"
import { readingQuestionsAsExercises } from "@/lib/reading"
import { toReadingTextData } from "@/server/services/reading"
import { ReadingReader } from "@/components/student/ReadingReader"
import { AppShell } from "@/components/layout/AppShell"

export default async function DevReadingText() {
  const row = await db.readingText.findFirst({ where: { isActive: true }, orderBy: { createdAt: "asc" } })
  if (!row) return <p>Нет текстов</p>
  const text = toReadingTextData(row)
  const questions = readingQuestionsAsExercises(text.id, text.questions)
  return <AppShell role="student" displayName="Демо"><ReadingReader title={text.title} level={text.level} sentences={text.sentences} questions={questions} /></AppShell>
}
