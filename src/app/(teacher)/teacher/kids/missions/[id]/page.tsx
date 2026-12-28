export const dynamic = "force-dynamic"
// The AI draft of a whole mission runs inside a server action on this page
export const maxDuration = 300

import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { toMissionData } from "@/server/services/missions"
import { KidsPlayEditor } from "@/components/teacher/KidsPlayEditor"
import { MissionEditor } from "@/components/teacher/MissionEditor"

export const metadata = { title: "Миссия" }

export default async function EditMissionPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const { id } = await params
  const row = await db.kidsMission.findUnique({ where: { id } })
  if (!row) notFound()
  const m = toMissionData(row)
  if (m.play) return <KidsPlayEditor key={row.updatedAt.toISOString()} mission lesson={{ id: m.id, title: m.title, emoji: m.emoji, sortOrder: m.sortOrder, isActive: m.isActive }} data={m.play} />
  return <MissionEditor initial={{ id: m.id, title: m.title, place: m.place ?? "", emoji: m.emoji, topic: m.topic ?? "", sortOrder: m.sortOrder, isActive: m.isActive, content: m.content }} />
}
