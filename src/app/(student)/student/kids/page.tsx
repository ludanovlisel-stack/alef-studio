export const dynamic = "force-dynamic"

import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { listKidsLessons } from "@/server/services/kids"
import { asPlayAge } from "@/lib/kids-play"
import { SchoolLessonsBanner } from "@/components/school/SchoolLessonsBanner"
import { IslandMap } from "@/components/kids/IslandMap"

export const metadata = { title: "Мои уроки" }


export default async function KidsMapPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true, kidAge: true, schoolGrade: true, bagrutTrack: true, kidsProgress: { select: { kidsLessonId: true, stars: true } } },
  })
  if (!student) redirect("/student/setup")

  const age = asPlayAge(student.kidAge)
  const lessons = (await listKidsLessons({ activeOnly: true })).filter((l) => !l.play || l.play.ages.includes(age))
  const starsOf = new Map(student.kidsProgress.map((p) => [p.kidsLessonId, p.stars]))
  const total = student.kidsProgress.reduce((sum, p) => sum + p.stars, 0)
  const nextId = lessons.find((l) => !starsOf.get(l.id))?.id

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6">
      <div className="relative flex items-center justify-center gap-3">
        <h1 className="lx-kids-title font-display text-[40px] leading-tight text-lx-text sm:text-[48px]">Мои уроки</h1>
        <span className="lx-glass inline-flex h-11 shrink-0 sm:absolute sm:end-0 items-center gap-2 rounded-full px-4 text-lead font-semibold text-lx-text" aria-label={`Звёзд: ${total}`}>
          ⭐ {total}
        </span>
      </div>

      <SchoolLessonsBanner student={student} className="mt-6" />

      {lessons.length === 0 ? (
        <p className="mt-16 text-center text-[20px] text-lx-muted">Скоро здесь появятся уроки! 🎈</p>
      ) : (
        <IslandMap
          storeKey="lx-kids-fox-at"
          nextId={nextId ?? null}
          isles={lessons.map((l) => ({
            id: l.id,
            href: `/student/kids/${l.id}`,
            title: l.title,
            stars: starsOf.get(l.id) ?? 0,
            glyph: l.kind === "letters"
              ? { kind: "letters" as const, text: l.letters.slice(0, 2).join("") }
              : { kind: "emoji" as const, text: l.emoji },
          }))}
        />
      )}
    </div>
  )
}
