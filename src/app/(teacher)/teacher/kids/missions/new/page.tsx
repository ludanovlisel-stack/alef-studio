// The AI draft of a whole mission runs inside a server action on this page
export const maxDuration = 300

import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { emptyMission } from "@/lib/missions"
import { MissionEditor } from "@/components/teacher/MissionEditor"

export const metadata = { title: "Новая миссия" }

export default async function NewMissionPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const last = await db.kidsMission.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } })
  return (
    <MissionEditor
      initial={{ title: "", place: "", emoji: "🧭", topic: "", sortOrder: (last?.sortOrder ?? 0) + 10, isActive: true, content: emptyMission() }}
    />
  )
}
