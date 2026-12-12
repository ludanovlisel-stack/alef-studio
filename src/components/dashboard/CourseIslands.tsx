"use client"

import Link from "next/link"
import { useEffect, useRef } from "react"
import { Check, Lock } from "lucide-react"
import type { PlaylistLesson } from "./StudentBento"

// The islands of the home picture, in turn, one per lesson of the programme
const ISLES = ["lighthouse", "school", "teacher", "library", "platform", "cafe"] as const

/** «Острова курса»: the lessons of the programme as islands on a dotted sea route; the fox waits on the current one */
export function CourseIslands({ lessons, currentId, courseTitle }: { lessons: PlaylistLesson[]; currentId: string | null; courseTitle: string | null }) {
  const row = useRef<HTMLOListElement>(null)

  // A long programme scrolls sideways: bring the current island into view without moving the page
  useEffect(() => {
    const ol = row.current
    const cur = ol?.querySelector<HTMLElement>("[data-state='current']")
    if (!ol || !cur) return
    ol.scrollLeft = cur.offsetLeft - ol.clientWidth / 2 + cur.offsetWidth / 2
  }, [currentId])

  if (!lessons.length) return null

  return (
    <section className="lx-glass lx-rim mt-4 p-5 sm:p-7" aria-labelledby="isles-title">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[#f1cf9c]">
            Мой маршрут{courseTitle ? ` · ${courseTitle}` : ""}
          </p>
          <h2 id="isles-title" className="mt-1.5 text-[28px] leading-tight text-lx-text sm:text-[30px]">Острова курса</h2>
        </div>
        <Link href="/student/program" className="lx-btn-ghost inline-flex h-11 shrink-0 items-center rounded-full px-5 text-[15px]">
          Вся программа
        </Link>
      </div>

      <ol ref={row} className="lx-isles" aria-label="Уроки программы">
        {lessons.map((l, i) => {
          const done = l.status === "COMPLETED"
          const current = l.assignmentId === currentId
          const state = current ? "current" : done ? "done" : l.lockNote ? "locked" : "open"
          const note = current ? "Сейчас" : done ? "Пройден" : l.lockNote ?? "Дальше"
          const inner = (
            <>
              <span className="lx-isle-pic" style={{ backgroundImage: `url(/cabinet/isle-${ISLES[i % ISLES.length]}.webp)` }}>
                {done && !current && <span className="lx-isle-done"><Check className="h-4 w-4" strokeWidth={3} aria-hidden /></span>}
                {state === "locked" && <span className="lx-isle-done !bg-[#29455c] !border-[#9fb6c8]"><Lock className="h-3.5 w-3.5" aria-hidden /></span>}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {current && <img className="lx-isle-fox" src="/cabinet/fox.webp" alt="" width={62} height={78} />}
              </span>
              <span className="lx-isle-k">Урок {i + 1}</span>
              <span className="lx-isle-t">{l.title}</span>
              <span className="lx-isle-s">{note}</span>
            </>
          )
          return (
            <li key={l.assignmentId}>
              {l.lockNote ? (
                <span className="lx-isle" data-state={state} aria-disabled="true">{inner}</span>
              ) : (
                <Link href={`/student/lessons/${l.lessonId}`} className="lx-isle" data-state={state} aria-current={current ? "step" : undefined}>
                  {inner}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
