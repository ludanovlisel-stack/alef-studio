export const dynamic = "force-dynamic"

import Link from "next/link"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { cn } from "@/lib/utils"
import { BAGRUT_TRACKS, gradeLabel, normalizeTrack } from "@/lib/school-curriculum"
import { allQuestions } from "@/lib/school-lessons"
import { schoolLessonsForStudent } from "@/server/services/school-lessons"

export const metadata = { title: "Школа и багрут" }

export default async function StudentSchoolPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { schoolGrade: true, bagrutTrack: true, schoolProgress: { select: { lessonId: true, bestScore: true } } },
  })
  if (!student) redirect("/student/setup")

  const lessons = await schoolLessonsForStudent(student)
  const best = new Map(student.schoolProgress.map((p) => [p.lessonId, p.bestScore]))
  const track = normalizeTrack(student.bagrutTrack)
  const groups = [
    { title: student.schoolGrade ? `Программа: ${gradeLabel(student.schoolGrade)}` : "", items: lessons.filter((l) => !l.bagrut) },
    { title: track ? `Подготовка к багруту · ${BAGRUT_TRACKS[track].he}` : "", items: lessons.filter((l) => l.bagrut) },
  ].filter((g) => g.title)
  const nextId = lessons.find((l) => !best.has(l.id))?.id

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6">
      <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-slate-900">Школа и багрут</h1>
      <p className="mt-1 text-sm text-slate-600">Уроки по программе израильской школы: объяснение, задания и текст. Результат сохраняется.</p>

      {!groups.length && <p className="mt-10 text-center text-slate-600">Преподаватель ещё не выбрал тебе класс.</p>}

      {groups.map((g) => (
        <section key={g.title} className="mt-8">
          <h2 className="text-[18px] font-semibold text-slate-900">{g.title}</h2>
          {g.items.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Скоро здесь появятся уроки.</p>
          ) : (
            <ol className="mt-3 space-y-3">
              {g.items.map((l) => {
                const score = best.get(l.id)
                return (
                  <li key={l.id}>
                    <Link href={`/student/school/${l.id}`}
                      className={cn("ds-press flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm hover:shadow-md", l.id === nextId && "ring-2 ring-amber-300")}>
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-[30px]">{l.emoji}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[17px] font-semibold text-slate-900">{l.title}</span>
                        <span className="block truncate text-sm text-slate-500">{l.topic} · {allQuestions(l.content).length} заданий</span>
                        {score !== undefined
                          ? <span className="text-sm text-emerald-700">Пройден · лучший результат {score}%</span>
                          : l.id === nextId ? <span className="text-sm font-semibold text-amber-700">Следующий — вперёд ▶</span> : null}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ol>
          )}
        </section>
      ))}
    </div>
  )
}
