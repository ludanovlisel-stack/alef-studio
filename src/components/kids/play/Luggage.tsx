"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { BAG_COLORS, bagFits, type Bag, type LuggagePlay } from "@/lib/mission-play"
import { chime } from "../sound"
import { Choices, paper, Slip, Speaker, Task, useGain, Words } from "./mission"
import { Art, Cover, Finish, Phrase, PlayFrame, sandBtn } from "./shared"

/** A belt of suitcases without tags: put those that fit through the X-ray, ask what is inside and give the right one back */
export function Luggage({ play }: { play: LuggagePlay }) {
  const [at, setAt] = useState(-2) // -2 cover, -1 words, then the passengers, then the end
  const [step, setStep] = useState<"look" | "ask" | "give" | "thanks">("look")
  const [open, setOpen] = useState<string[]>([])
  const [slip, setSlip] = useState("")
  const [clean, setClean] = useState(true)
  const gain = useGain()
  const owner = play.owners[at]
  const returned = play.owners.slice(0, Math.max(0, at + (step === "thanks" ? 1 : 0))).map((o) => o.bag)
  const belt = play.bags.filter((b) => !returned.includes(b.id))
  const some = owner ? belt.filter((b) => bagFits(b, owner.lookFacts)) : []
  const thing = (he: string) => play.words.find((w) => w.he === he)

  function go(n: number) { setAt(n); setStep("look"); setOpen([]); setSlip(""); setClean(true); window.scrollTo({ top: 0 }) }
  function tap(b: Bag) {
    if (step === "look") {
      if (open.includes(b.id)) return
      if (!bagFits(b, owner.lookFacts)) { chime(false); setClean(false); setSlip("Этот чемодан выглядит не так. Перечитай, что сказал пассажир."); return }
      const next = [...open, b.id]
      chime(true); setOpen(next); setSlip("")
      if (next.length === some.length) { gain(clean); setClean(true); setStep("ask") }
    } else if (step === "give") {
      if (b.id === owner.bag) { chime(true); gain(clean); setSlip(""); setStep("thanks") }
      else { chime(false); setClean(false); setSlip("Внутри лежит другое. Посмотри на рентген ещё раз.") }
    }
  }

  if (at === -2) return (
    <PlayFrame scene="hall" title={play.title} progress={null}>
      <Cover kind="Детектив в аэропорту" title={play.title} text={play.intro} art={<Art name="airport" className="h-48 sm:h-60" />}><button type="button" className={sandBtn} onClick={() => go(-1)}>Взяться за дело</button></Cover>
    </PlayFrame>
  )
  if (at === -1) return <PlayFrame scene="hall" title={play.title} progress={0}><Words words={play.words} go="К ленте с чемоданами" onNext={() => go(0)} /></PlayFrame>
  if (!owner) return (
    <PlayFrame scene="hall" title={play.title} progress={1}>
      <Finish title="Все чемоданы вернулись!" text={play.end.ru} onAgain={() => go(-2)}>
        <div className="mx-auto mt-4 w-40"><Suitcase bag={belt[0]} open things={belt[0].things.map((t) => thing(t)?.emoji ?? "")} /></div>
        <div className="mt-3 flex justify-center"><Phrase say={play.end.line} center auto /></div>
      </Finish>
    </PlayFrame>
  )

  const live = step === "look" || step === "give"
  return (
    <PlayFrame scene="hall" title={play.title} progress={at / play.owners.length}>
      <div className="grid flex-1 items-center gap-5 lg:grid-cols-[1fr_1.1fr]">
        <section key={at} className={paper} aria-live="polite">
          <Speaker name={owner.name} emoji={owner.emoji}>
            {step === "thanks" ? <Phrase key="t" say={owner.thanks} auto /> : <><Phrase key="h" say={owner.hello} auto /><div className="mt-2"><Phrase key="l" say={owner.look} /></div></>}
          </Speaker>
          {step === "look" && <Task>Какие чемоданы подходят? Просвети их рентгеном: ещё {some.length - open.length}</Task>}
          {step === "ask" && <Choices ask="Подходит не один. Что спросить, чтобы найти нужный?" items={owner.questions} onRight={() => setStep("give")} />}
          {step === "give" && <><div className="mt-4 border-s-4 border-[#e2ad6c] ps-4"><Phrase say={owner.inside} big /></div><Task>Отдай чемодан хозяину</Task></>}
          {step === "thanks" && <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={() => go(at + 1)}>{at + 1 < play.owners.length ? "Следующий пассажир" : "Чей же последний?"}</button>}
          <Slip>{slip}</Slip>
        </section>
        <ul className="lx-play-belt grid grid-cols-3 items-end gap-x-2 gap-y-4 rounded-[28px] p-3 pb-5 sm:gap-4 sm:p-5 sm:pb-7" aria-label="Лента с чемоданами">
          {belt.map((b) => {
            const seen = open.includes(b.id), on = live && (step === "look" || seen)
            return (
              <li key={b.id}>
                <button type="button" disabled={!on} onClick={() => tap(b)} aria-label={`${BAG_COLORS[b.color][1]} чемодан, ${b.big ? "большой" : "маленький"}${seen ? `, внутри: ${b.things.map((t) => thing(t)?.ru).join(", ")}` : ""}`}
                  className={cn("flex h-36 w-full items-end justify-center rounded-3xl border-4 border-transparent p-1 sm:h-44", on && "ds-press", step === "give" && seen && "border-[#ffd48a]", !on && step !== "thanks" && "opacity-45")}>
                  <Suitcase bag={b} open={seen} things={b.things.map((t) => thing(t)?.emoji ?? "")} />
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </PlayFrame>
  )
}

function Suitcase({ bag, open, things }: { bag: Bag; open: boolean; things: string[] }) {
  const c = BAG_COLORS[bag.color][0]
  return (
    <svg viewBox="0 0 120 130" className={bag.big ? "h-full max-w-full" : "h-[68%] max-w-full"} aria-hidden="true">
      <path d="M42 30V12a5 5 0 0 1 5-5h26a5 5 0 0 1 5 5v18" fill="none" stroke="#3a3f4b" strokeWidth="7" />
      <circle cx="30" cy="122" r="7" fill="#2b2f38" /><circle cx="90" cy="122" r="7" fill="#2b2f38" />
      <rect x="6" y="26" width="108" height="93" rx="15" fill={open ? "#0a2540" : c} stroke={c} strokeWidth="6" />
      {open
        ? <g className="kids-pop"><rect x="14" y="34" width="92" height="77" rx="9" fill="#114a78" />{things.map((t, i) => <text key={t} x={37 + i * 46} y="75" fontSize="38" textAnchor="middle" dominantBaseline="central">{t}</text>)}</g>
        : <><path d="M34 30v86M86 30v86" stroke="rgba(0,0,0,0.22)" strokeWidth="6" /><path d="M46 52h28M46 64h18" stroke="rgba(255,255,255,0.55)" strokeWidth="5" strokeLinecap="round" /></>}
    </svg>
  )
}
