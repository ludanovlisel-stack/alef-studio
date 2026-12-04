export const dynamic = "force-dynamic"

import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { getPracticeData } from "@/server/services/practice"
import { PracticeTiles } from "@/components/student/PracticeTiles"
import { db } from "@/server/db"

export const metadata = { title: "Практика" }

export default async function PracticePage() {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const [data, readingCount] = await Promise.all([
    getPracticeData(session.user.id, { withExercises: false }),
    db.readingText.count({ where: { isActive: true } }),
  ])
  if (!data) redirect("/student/setup")
  return <PracticeTiles wordsCount={data.words.length} homeworkOpen={data.homeworkOpen} readingCount={readingCount} />
}
