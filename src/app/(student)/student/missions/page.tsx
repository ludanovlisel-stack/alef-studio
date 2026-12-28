export const dynamic = "force-dynamic"

import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { levelFor } from "@/lib/missions"
import { listMissions } from "@/server/services/missions"
import { listKidsLessons } from "@/server/services/kids"
import { PLAY_NAMES } from "@/lib/kids-play"
import { isMission } from "@/lib/mission-play"
import { SchoolLessonsBanner } from "@/components/school/SchoolLessonsBanner"
import { MissionsHome } from "@/components/missions/MissionsHome"

export const metadata = { title: "Миссии" }

export default async function MissionsMapPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true, schoolGrade: true, bagrutTrack: true, missionProgress: { select: { missionId: true, bestXp: true, bestRecord: true } }, kidsProgress: { select: { kidsLessonId: true } } },
  })
  if (!student) redirect("/student/setup")

  const [missions, lessons] = await Promise.all([listMissions({ activeOnly: true }), listKidsLessons({ activeOnly: true })])
  const played = new Set(student.kidsProgress.map((p) => p.kidsLessonId))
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
        plays: lessons.flatMap((l) => (l.play?.ages.includes("teen") ? [{ id: l.id, title: l.title, emoji: l.emoji, name: PLAY_NAMES[l.play.play.kind], done: played.has(l.id) }] : [])),
        missions: missions.map((m) => {
          const p = progress.get(m.id)
          return { id: m.id, title: m.title, place: m.place, emoji: m.emoji, scene: m.play && isMission(m.play.play) ? m.play.play.intro : m.content.scene, game: m.play ? PLAY_NAMES[m.play.play.kind] : null, done: p ? { xp: p.bestXp, record: p.bestRecord } : null }
        }),
      }}
      banner={<SchoolLessonsBanner student={student} className="mt-4" />}
    />
  )
}
