export const dynamic = "force-dynamic"
// The AI draft of a whole mission runs inside a server action on this page
export const maxDuration = 300

import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { toMissionData } from "@/server/services/missions"
import { MissionEditor } from "@/components/teacher/MissionEditor"

export const metadata = { title: "Миссия" }

export default async function EditMissionPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const { id } = await params
  const row = await db.kidsMission.findUnique({ where: { id } })
  if (!row) notFound()
  const m = toMissionData(row)
  return <MissionEditor initial={{ id: m.id, title: m.title, place: m.place ?? "", emoji: m.emoji, topic: m.topic ?? "", sortOrder: m.sortOrder, isActive: m.isActive, content: m.content }} />
}
