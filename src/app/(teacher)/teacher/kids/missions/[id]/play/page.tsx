export const dynamic = "force-dynamic"

import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { buildChallenge, buildMissionTraining } from "@/lib/missions"
import { newSessionId } from "@/lib/practice"
import { toMissionData } from "@/server/services/missions"
import { KidsPlay } from "@/components/kids/play/KidsPlay"
import { MissionPlayer } from "@/components/missions/MissionPlayer"

export const metadata = { title: "Проверка миссии" }

/** The teacher plays the mission as a 9–12 year old sees it; nothing is saved */
export default async function PlayMissionPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const { id } = await params
  const row = await db.kidsMission.findUnique({ where: { id } })
  if (!row) notFound()
  const m = toMissionData(row)
  if (m.play) return <div className="mt-4 [contain:paint]"><KidsPlay play={m.play.play} audio={m.play.audio} older mission="" backHref="/teacher/kids" /></div>
  return (
    <div className="min-h-full">
      <MissionPlayer
        key={newSessionId()}
        mission={{ id: m.id, title: m.title, emoji: m.emoji, place: m.place }}
        content={m.content}
        training={buildMissionTraining(m.content)}
        challenge={buildChallenge(m.content)}
        totalXp={0}
        bestRecord={0}
        preview
        backHref="/teacher/kids"
      />
    </div>
  )
}
