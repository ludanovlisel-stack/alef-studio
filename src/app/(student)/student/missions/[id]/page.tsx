export const dynamic = "force-dynamic"

import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { buildChallenge, buildMissionTraining } from "@/lib/missions"
import { newSessionId } from "@/lib/practice"
import { toMissionData } from "@/server/services/missions"
import { KidsPlay } from "@/components/kids/play/KidsPlay"
import { MissionPlayer } from "@/components/missions/MissionPlayer"

export default async function MissionPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const { id } = await params
  const [row, student] = await Promise.all([
    db.kidsMission.findUnique({ where: { id } }),
    db.studentProfile.findUnique({ where: { userId: session.user.id }, select: { missionProgress: { select: { missionId: true, bestXp: true, bestRecord: true } } } }),
  ])
  if (!row || !row.isActive) notFound()
  const m = toMissionData(row)
  if (m.play) return <KidsPlay key={id} play={m.play.play} audio={m.play.audio} older mission={id} backHref="/student/missions" />
  const own = student?.missionProgress.find((p) => p.missionId === id)
  // Points of the other missions: this one's best is replaced by the new result when it is higher
  const otherXp = (student?.missionProgress ?? []).filter((p) => p.missionId !== id).reduce((n, p) => n + p.bestXp, 0)
  return (
    <MissionPlayer
      key={newSessionId()}
      mission={{ id: m.id, title: m.title, emoji: m.emoji, place: m.place }}
      content={m.content}
      training={buildMissionTraining(m.content)}
      challenge={buildChallenge(m.content)}
      totalXp={otherXp}
      bestRecord={own?.bestRecord ?? 0}
    />
  )
}
