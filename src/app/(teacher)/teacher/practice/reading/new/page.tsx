// The AI draft runs inside a server action on this page
export const maxDuration = 300

import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { ReadingTextEditor } from "@/components/teacher/ReadingTextEditor"

export const metadata = { title: "Новый текст для чтения" }

export default async function NewReadingTextPage({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const { level } = await searchParams
  return (
    <ReadingTextEditor
      initial={{ level: level ?? "ALEF", title: "", topic: "", sentences: [], questions: [], isActive: true }}
    />
  )
}
