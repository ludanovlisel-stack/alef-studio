"use client"

import { useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { stableShuffle } from "@/lib/shuffle"
import type { HuntPlay } from "@/lib/kids-play"
import { chime } from "../sound"
import { Art, Cover, Finish, Phrase, PlayFrame, sandBtn, Spoken } from "./shared"

const LIT = 80 // px from the middle of the lantern: an animal in its light can be chosen
const LEFT = 3

/** A zoo at night: a voice comes out of the dark, the lantern finds who it is; then one of them is gone */
export function Hunt({ play }: { play: HuntPlay }) {
  const [at, setAt] = useState(-1)
  const [met, setMet] = useState(false)
  const [other, setOther] = useState<string | null>(null)
  const [places] = useState(() => stableShuffle(play.words, true))
  const [gone] = useState(() => stableShuffle(play.words.map((w) => w.he)).slice(0, LEFT))
  const field = useRef<HTMLDivElement>(null)
  const light = useRef({ x: -999, y: -999 })
  const lit = useRef(true)
  const finds = play.finds.length, total = finds + gone.length
  const word = (he: string) => play.words.find((w) => w.he === he)
  const find = play.finds[at], away = word(gone[at - finds] ?? "")
  const asleep = play.finds.slice(0, met ? at + 1 : Math.max(at, 0)).map((f) => f.word)

  function go(n: number) { setAt(n); setMet(false); setOther(null); window.scrollTo({ top: 0 }) }
  function shine(x: number, y: number) {
    light.current = { x, y }
    field.current?.style.setProperty("--x", `${x}px`)
    field.current?.style.setProperty("--y", `${y}px`)
  }
  function follow(e: React.PointerEvent) {
    const box = field.current?.getBoundingClientRect()
    if (box) shine(e.clientX - box.left, e.clientY - box.top)
  }
  const middle = (el: HTMLElement) => ({ x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2 })
  /** A finger has no hover: the first touch brings the light, the next one chooses */
  function touch(el: HTMLElement) {
    const m = middle(el)
    lit.current = Math.hypot(m.x - light.current.x, m.y - light.current.y) < LIT
  }
  function choose(he: string) {
    if (met || !lit.current) return
    if (he === find.word) { chime(true); setMet(true); setOther(null) } else { chime(false); setOther(he) }
  }

  if (at < 0) return (
    <PlayFrame scene="night" title={play.title} progress={null}>
      <Cover kind="Поиск с фонариком" title={play.title} text={play.intro} art={<Art name="zoo" className="h-44 sm:h-60" />}>
        <button type="button" className={sandBtn} onClick={() => go(0)}>Включить фонарик</button>
      </Cover>
    </PlayFrame>
  )
  if (at >= total) return (
    <PlayFrame scene="night" title={play.title} progress={1}>
      <Finish title="Все звери на месте" text="Каждый нашёлся по голосу. Теперь в зоопарке тихо, и все спят." onAgain={() => go(-1)}>
        <p className="mt-4 text-balance text-[40px] leading-tight" aria-hidden="true">{play.words.map((w) => w.emoji).join(" ")}</p>
        {play.end && <div className="mt-4"><Phrase say={play.end} big center auto /></div>}
      </Finish>
    </PlayFrame>
  )
  if (away) return (
    <PlayFrame scene="night" title={play.title} progress={at / total}>
      <div key={at} className="grid flex-1 content-center items-center gap-5 lg:grid-cols-[3fr_2fr]">
        <ul className="grid grid-cols-3 gap-3 rounded-[28px] bg-[#1d5a4c] p-4 sm:grid-cols-5">
          {places.map((w) => <li key={w.he} className={cn("flex h-20 items-center justify-center rounded-2xl text-[46px] sm:h-28 sm:text-[60px]", w.he === away.he ? "border-4 border-dashed border-[#f7ddb0] text-[#f7ddb0]" : "bg-[#2b7460]")} aria-label={w.he === away.he ? "Пустое место" : w.ru}>{w.he === away.he ? "?" : w.emoji}</li>)}
        </ul>
        <div className="lx-play-paper kids-pop rounded-[28px] p-6"><Spoken say={away} ask="Кто проснулся и убежал? Назови его на иврите!" onNext={() => go(at + 1)} /></div>
      </div>
    </PlayFrame>
  )

  const seen = other ? word(other) : null
  return (
    <PlayFrame scene="night" title={play.title} progress={at / total}>
      <div className="grid flex-1 content-start items-center gap-4 lg:grid-cols-[2fr_3fr] lg:content-center">
        <section key={at} className="lx-play-paper kids-pop rounded-[28px] p-4 sm:p-6">
          <p className="text-[18px] font-semibold">{met ? "Нашли! Скажи это вслух:" : "Кто это сказал? Посвети и нажми на него."}</p>
          <div className="mt-2"><Phrase say={find.line} big auto translation={met ? "shown" : "none"} /></div>
          {seen && <p className="mt-2 text-[18px]" role="status">Это {seen.ru}: <span className="font-hebrew text-[22px] font-semibold" lang="he" dir="rtl">{seen.he}</span>. Ищи дальше!</p>}
          {met && <button type="button" className={cn(sandBtn, "mt-4 w-full")} onClick={() => go(at + 1)}>{at + 1 === finds ? "Все нашлись" : "Искать следующего"}</button>}
        </section>
        <div ref={field} onPointerMove={follow} onPointerDown={follow}
          className="relative grid touch-none grid-cols-3 gap-1 overflow-hidden rounded-[28px] bg-[linear-gradient(#2b7460,#1d5a4c)] p-2 sm:grid-cols-5 sm:p-4">
          {places.map((w, i) => {
            const sleeps = asleep.includes(w.he)
            return (
              <button key={w.he} type="button" aria-label={w.ru} disabled={sleeps}
                onPointerDownCapture={(e) => touch(e.currentTarget)}
                onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) { const m = middle(e.currentTarget); shine(m.x, m.y); lit.current = true } }}
                onClick={() => choose(w.he)}
                className={cn("flex h-[92px] items-center justify-center rounded-3xl text-[50px] leading-none sm:h-36 sm:text-[64px]", sleeps && "z-10 opacity-60", ["items-start", "items-end", "items-center"][i % 3], other === w.he && "kids-shake")}>
                <span aria-hidden="true">{w.emoji}</span>{sleeps && <span className="text-[20px]" aria-hidden="true">💤</span>}
              </button>
            )
          })}
          <div className="lx-play-dark pointer-events-none absolute inset-0" aria-hidden="true" />
        </div>
      </div>
    </PlayFrame>
  )
}
