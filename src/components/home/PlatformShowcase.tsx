"use client"

import { useId, useRef, useState } from "react"
import Image from "next/image"
import { cn } from "@/lib/utils"

export interface PlatformView {
  key: string
  tab: string
  title: string
  text: string
  image: string
  alt: string
}

/**
 * Real screens of the student's cabinet, one at a time, switched with tabs (arrow keys move between them).
 * The pictures are screenshots of the test student's cabinet: the interface is real, the learner is made up.
 */
export function PlatformShowcase({ views }: { views: PlatformView[] }) {
  const [active, setActive] = useState(0)
  const tabs = useRef<Array<HTMLButtonElement | null>>([])
  const base = useId()
  const view = views[active]

  function onKey(e: React.KeyboardEvent, i: number) {
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0
    if (!dir) return
    e.preventDefault()
    const next = (i + dir + views.length) % views.length
    setActive(next)
    tabs.current[next]?.focus()
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.6fr)] lg:items-center lg:gap-12">
      <div>
        <div role="tablist" aria-label="Разделы личного кабинета" aria-orientation="vertical" className="flex flex-wrap gap-2 lg:flex-col lg:flex-nowrap lg:gap-1">
          {views.map((v, i) => {
            const on = i === active
            return (
              <button
                key={v.key}
                ref={(el) => { tabs.current[i] = el }}
                id={`${base}-tab-${v.key}`}
                role="tab"
                type="button"
                aria-selected={on}
                aria-controls={`${base}-panel`}
                tabIndex={on ? 0 : -1}
                onClick={() => setActive(i)}
                onKeyDown={(e) => onKey(e, i)}
                className={cn(
                  "group shrink-0 rounded-full border px-4 py-2 text-left text-[15px] transition-colors lg:rounded-none lg:border-0 lg:border-l-2 lg:px-5 lg:py-3.5",
                  on
                    ? "border-[rgba(229,195,138,0.75)] bg-[rgba(229,195,138,0.14)] text-lx-text lg:border-l-[#E5C38A] lg:bg-[linear-gradient(90deg,rgba(229,195,138,0.16),transparent)]"
                    : "border-[rgba(245,233,213,0.14)] text-lx-muted hover:text-lx-text lg:border-l-[rgba(245,233,213,0.12)]",
                )}
              >
                <span className="block font-medium">{v.tab}</span>
                <span className={cn("hidden text-[14px] leading-snug lg:block", on ? "mt-1 text-lx-muted" : "sr-only")}>{v.text}</span>
              </button>
            )
          })}
        </div>
        {/* On phones the description goes under the tabs */}
        <p className="mt-4 text-[15px] leading-relaxed text-lx-muted lg:hidden">{view.text}</p>
      </div>

      <figure id={`${base}-panel`} role="tabpanel" aria-labelledby={`${base}-tab-${view.key}`} className="relative min-w-0">
        {/* Warm lamplight behind the screen, so it seems to glow on a desk */}
        <span aria-hidden="true" className="pointer-events-none absolute -inset-x-10 -inset-y-12 rounded-full bg-[radial-gradient(closest-side,rgba(229,195,138,0.26),rgba(229,195,138,0.08)_55%,transparent)]" />
        {/* A word card from the beginners' café lesson, floating by the screen (wide screens only) */}
        <div aria-hidden="true" className="lx-anim absolute -bottom-8 -start-10 z-10 hidden w-[150px] -rotate-6 rounded-[18px] border border-[rgba(229,195,138,0.55)] bg-[linear-gradient(160deg,#f7ecd8,#ead6b2)] px-4 py-3 text-center text-[#17332f] shadow-[0_18px_40px_rgba(5,18,14,0.5)] motion-safe:[animation:lx-float_7s_ease-in-out_infinite] lg:block [--lx-tilt:-6deg]">
          <p lang="he" dir="rtl" className="font-hebrew text-[30px] leading-tight">קָפֶה</p>
          <p className="text-[13px] text-[#4a5a52]">кафэ́ · кофе</p>
        </div>
        <div className="relative overflow-hidden rounded-[20px] border border-[rgba(229,195,138,0.35)] bg-[#092B2E] shadow-[0_30px_80px_rgba(4,14,11,0.55),0_0_0_6px_rgba(245,233,213,0.04)]">
          {/* A plain window bar, so the picture reads as a screen of the site */}
          <div className="flex items-center gap-2 border-b border-[rgba(245,233,213,0.1)] px-4 py-2.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[rgba(229,160,130,0.55)]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[rgba(229,195,138,0.6)]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[rgba(155,176,143,0.6)]" />
            <span className="ms-3 truncate rounded-full bg-[rgba(245,233,213,0.07)] px-3 py-0.5 text-[12px] text-lx-muted">studiolexivrit.com · личный кабинет</span>
          </div>
          <div className="relative aspect-[16/10]">
            {views.map((v, i) => (
              <Image
                key={v.key}
                src={v.image}
                alt={v.alt}
                fill
                sizes="(min-width: 1024px) 760px, 100vw"
                className={cn("object-cover object-top transition-opacity duration-300", i === active ? "opacity-100" : "opacity-0")}
                aria-hidden={i !== active}
              />
            ))}
          </div>
        </div>
        <figcaption className="relative mt-3 text-[13px] text-lx-muted lg:ps-[130px]">
          <span className="text-lx-text">{view.title}.</span> Настоящий интерфейс кабинета; на снимке — тестовый ученик, без данных реальных людей.
        </figcaption>
      </figure>
    </div>
  )
}
