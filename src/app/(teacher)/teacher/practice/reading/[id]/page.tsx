export const dynamic = "force-dynamic"
// The AI draft runs inside a server action on this page
export const maxDuration = 300

import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { toReadingTextData } from "@/server/services/reading"
import { ReadingTextEditor } from "@/components/teacher/ReadingTextEditor"

export const metadata = { title: "Текст для чтения" }

export default async function EditReadingTextPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const { id } = await params
  const row = await db.readingText.findUnique({ where: { id } })
  if (!row) notFound()
  const t = toReadingTextData(row)
  return <ReadingTextEditor initial={{ ...t, topic: t.topic ?? "" }} />
}
