export const dynamic = "force-dynamic"

import Link from "next/link"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { cn } from "@/lib/utils"
import { levelFor } from "@/lib/missions"
import { listMissions } from "@/server/services/missions"
import { SchoolLessonsBanner } from "@/components/school/SchoolLessonsBanner"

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
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6">
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-sky-700">Уровень {lvl.level}</p>
            <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-slate-900">{lvl.name}</h1>
          </div>
          <p className="text-[22px] font-semibold text-sky-700">{totalXp} XP</p>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-sky-500" style={{ width: `${pct}%` }} /></div>
        {lvl.to && <p className="mt-1 text-xs text-slate-500">до следующего уровня {lvl.to - totalXp} XP</p>}

        <p className="mt-5 text-sm font-semibold text-slate-700">Значки</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {missions.map((m) => (
            <span key={m.id} title={m.title}
              className={cn("flex h-11 w-11 items-center justify-center rounded-xl text-[24px]", progress.has(m.id) ? "bg-amber-100" : "bg-slate-100 opacity-40 grayscale")}>
              {m.emoji}
            </span>
          ))}
        </div>
      </section>

      <SchoolLessonsBanner student={student} className="mt-6" />

      <h2 className="mt-8 text-[20px] font-semibold text-slate-900">Маршрут</h2>
      {missions.length === 0 ? (
        <p className="mt-4 text-slate-600">Скоро здесь появятся миссии.</p>
      ) : (
        <ol className="relative mt-4 space-y-3 border-s-2 border-dashed border-sky-200 ps-6">
          {missions.map((m, i) => {
            const p = progress.get(m.id)
            const isNext = m.id === nextId
            return (
              <li key={m.id} className="relative">
                <span className={cn("absolute -start-[34px] top-5 flex h-5 w-5 items-center justify-center rounded-full border-2",
                  p ? "border-emerald-500 bg-emerald-500" : isNext ? "border-sky-500 bg-white" : "border-slate-300 bg-white")} aria-hidden="true" />
                <Link href={`/student/missions/${m.id}`}
                  className={cn("ds-press flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm hover:shadow-md", isNext && "ring-2 ring-sky-400")}>
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-[30px]">{m.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Миссия {i + 1}{m.place ? ` · ${m.place}` : ""}</span>
                    <span className="block text-[18px] font-semibold text-slate-900">{m.title}</span>
                    {p
                      ? <span className="text-sm text-emerald-700">Пройдена · {p.bestXp} XP · рекорд {p.bestRecord}</span>
                      : isNext ? <span className="text-sm font-semibold text-sky-700">Следующая — вперёд ▶</span> : <span className="text-sm text-slate-500">Ещё не пройдена</span>}
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
