export const dynamic = "force-dynamic"

import Link from "next/link"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { cn } from "@/lib/utils"
import { listKidsLessons } from "@/server/services/kids"
import { SchoolLessonsBanner } from "@/components/school/SchoolLessonsBanner"

export const metadata = { title: "Мои уроки" }

const BUBBLES = ["bg-sky-200", "bg-amber-200", "bg-emerald-200", "bg-rose-200", "bg-orange-200", "bg-lime-200"]

export default async function KidsMapPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { schoolGrade: true, bagrutTrack: true, kidsProgress: { select: { kidsLessonId: true, stars: true } } },
  })
  if (!student) redirect("/student/setup")

  const lessons = await listKidsLessons({ activeOnly: true })
  const starsOf = new Map(student.kidsProgress.map((p) => [p.kidsLessonId, p.stars]))
  const total = student.kidsProgress.reduce((sum, p) => sum + p.stars, 0)
  const nextId = lessons.find((l) => !starsOf.get(l.id))?.id

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-ink">Мои уроки</h1>
        <span className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-4 text-[18px] font-semibold text-ink shadow-sm">
          ⭐ {total}
        </span>
      </div>

      <SchoolLessonsBanner student={student} className="mt-6" />

      {lessons.length === 0 ? (
        <p className="mt-16 text-center text-[20px] text-ink-2">Скоро здесь появятся уроки! 🎈</p>
      ) : (
        <ol className="mt-8 flex flex-col gap-6">
          {lessons.map((l, i) => {
            const stars = starsOf.get(l.id) ?? 0
            const isNext = l.id === nextId
            return (
              <li key={l.id} className={cn("flex", i % 2 ? "justify-end" : "justify-start")}>
                <Link
                  href={`/student/kids/${l.id}`}
                  className="ds-press group flex w-[min(320px,85%)] items-center gap-4 rounded-[32px] bg-white/85 p-3 pe-5 shadow-sm hover:bg-white"
                >
                  <span className={cn(
                    "flex h-20 w-20 shrink-0 items-center justify-center rounded-full text-[44px] shadow-inner",
                    BUBBLES[i % BUBBLES.length],
                    isNext && "kids-bounce ring-4 ring-emerald-400",
                  )}>
                    {l.kind === "letters"
                      ? <span className="font-hebrew text-[30px] font-semibold leading-none text-ink" dir="rtl">{l.letters.slice(0, 2).join("")}</span>
                      : l.emoji}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[20px] font-semibold leading-tight text-ink">{l.title}</span>
                    <span className="mt-1 block text-[20px] tracking-[2px]" aria-label={`${stars} из 3 звёзд`}>
                      {[1, 2, 3].map((n) => <span key={n} className={n > stars ? "opacity-25 grayscale" : ""}>⭐</span>)}
                    </span>
                    {isNext && <span className="mt-1 block text-sm font-semibold text-emerald-700">Играть ▶</span>}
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
