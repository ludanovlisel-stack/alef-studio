export const dynamic = "force-dynamic"
// The AI word list runs inside a server action on this page
export const maxDuration = 300

import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { toKidsLessonData } from "@/server/services/kids"
import { KidsLessonEditor } from "@/components/teacher/KidsControls"
import { KidsPlayEditor } from "@/components/teacher/KidsPlayEditor"

export const metadata = { title: "Детский урок" }

export default async function EditKidsLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const { id } = await params
  const row = await db.kidsLesson.findUnique({ where: { id } })
  if (!row) notFound()
  const l = toKidsLessonData(row)
  if (l.play) return <KidsPlayEditor key={row.updatedAt.toISOString()} lesson={{ id: l.id, title: l.title, emoji: l.emoji, sortOrder: l.sortOrder, isActive: l.isActive }} data={l.play} />
  return <KidsLessonEditor initial={{ ...l, kind: l.kind === "letters" ? "letters" : "words", topic: l.topic ?? "" }} />
}
