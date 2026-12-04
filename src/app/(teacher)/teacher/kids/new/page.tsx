// The AI word list runs inside a server action on this page
export const maxDuration = 300

import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { KidsLessonEditor } from "@/components/teacher/KidsControls"

export const metadata = { title: "Новый детский урок" }

export default async function NewKidsLessonPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const last = await db.kidsLesson.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } })
  const letters = (await searchParams).kind === "letters"
  return (
    <KidsLessonEditor
      initial={{
        kind: letters ? "letters" : "words", letters: [], title: letters ? "Буквы" : "", emoji: letters ? "🔤" : "⭐",
        topic: "", sortOrder: (last?.sortOrder ?? 0) + 10, words: [], isActive: true,
      }}
    />
  )
}
