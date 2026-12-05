export const dynamic = "force-dynamic"

import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { buildPracticeSession, isPracticeSection, newSessionId, PRACTICE_META } from "@/lib/practice"
import { getPracticeData } from "@/server/services/practice"
import { PracticeSession } from "@/components/student/PracticeSession"

interface Props {
  params: Promise<{ section: string }>
}

export async function generateMetadata({ params }: Props) {
  const { section } = await params
  return { title: isPracticeSection(section) ? `${PRACTICE_META[section].title} · Практика` : "Практика" }
}

export default async function PracticeSectionPage({ params }: Props) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const { section } = await params
  if (!isPracticeSection(section)) notFound()
  if (section === "homework") redirect("/student/homework")

  const data = await getPracticeData(session.user.id)
  if (!data) redirect("/student/setup")

  const pool = section === "grammar" ? data.grammarExercises : data.exercises
  const tasks = buildPracticeSession(section, data.words, pool, data.own[section], data.auto[section])
  // A new key remounts the session when "Ещё раз" asks the server for a new set
  const seed = newSessionId()

  return <PracticeSession key={seed} section={section} tasks={tasks} />
}
