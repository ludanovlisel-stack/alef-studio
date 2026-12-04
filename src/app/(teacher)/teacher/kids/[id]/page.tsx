export const dynamic = "force-dynamic"
// The AI word list runs inside a server action on this page
export const maxDuration = 300

import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { toKidsLessonData } from "@/server/services/kids"
import { KidsLessonEditor } from "@/components/teacher/KidsControls"

export const metadata = { title: "Детский урок" }

export default async function EditKidsLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const { id } = await params
  const row = await db.kidsLesson.findUnique({ where: { id } })
  if (!row) notFound()
  const l = toKidsLessonData(row)
  return <KidsLessonEditor initial={{ ...l, topic: l.topic ?? "" }} />
}
