export const dynamic = "force-dynamic"

import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { levelFor } from "@/lib/missions"
import { listMissions } from "@/server/services/missions"
import { SchoolLessonsBanner } from "@/components/school/SchoolLessonsBanner"
import { MissionsHome } from "@/components/missions/MissionsHome"

export const metadata = { title: "Миссии" }

export default async function MissionsMapPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { schoolGrade: true, bagrutTrack: true, missionProgress: { select: { missionId: true, bestXp: true, bestRecord: true } } },
  })
  if (!student) redirect("/student/setup")

  const missions = await listMissions({ activeOnly: true })
  const progress = new Map(student.missionProgress.map((p) => [p.missionId, p]))
  const totalXp = student.missionProgress.reduce((n, p) => n + p.bestXp, 0)
  const lvl = levelFor(totalXp)
  const pct = lvl.to ? Math.round(((totalXp - lvl.from) / (lvl.to - lvl.from)) * 100) : 100
  const nextId = missions.find((m) => !progress.has(m.id))?.id

  return (
    <MissionsHome
      data={{
        level: lvl.level,
        levelName: lvl.name,
        totalXp,
        pct,
        toNext: lvl.to ? lvl.to - totalXp : null,
        nextId: nextId ?? null,
        missions: missions.map((m) => {
          const p = progress.get(m.id)
          return { id: m.id, title: m.title, place: m.place, emoji: m.emoji, scene: m.content.scene, done: p ? { xp: p.bestXp, record: p.bestRecord } : null }
        }),
      }}
      banner={<SchoolLessonsBanner student={student} className="mt-4" />}
    />
  )
}
