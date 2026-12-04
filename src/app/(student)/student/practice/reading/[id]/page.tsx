export const dynamic = "force-dynamic"

import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { readingQuestionsAsExercises } from "@/lib/reading"
import { withShuffledOptions } from "@/lib/shuffle"
import { toReadingTextData } from "@/server/services/reading"
import { ReadingReader } from "@/components/student/ReadingReader"

export default async function ReadingTextPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const { id } = await params
  const row = await db.readingText.findUnique({ where: { id } })
  if (!row || !row.isActive) notFound()

  const text = toReadingTextData(row)
  const questions = readingQuestionsAsExercises(text.id, text.questions)
    .map((q) => ({ ...q, content: withShuffledOptions(q.content) }))
  return <ReadingReader title={text.title} level={text.level} sentences={text.sentences} questions={questions} />
}
