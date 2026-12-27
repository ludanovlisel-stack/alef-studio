"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { stableShuffle } from "@/lib/shuffle"
import { lettersOf, type LetterPlay } from "@/lib/kids-play"
import { chime } from "../sound"
import { Glyph, LetterEnd, LetterName, Meet } from "./letters"
import { Cover, Phrase, PlayFrame, sandBtn } from "./shared"

const SIDE = 5
/** Trails from the bottom row to the top one; a trail never touches itself, so there is one way on from every square */
const TRAILS = [
  [20, 15, 16, 17, 12, 7, 8, 9, 4],
  [24, 23, 18, 13, 12, 11, 6, 1],
  [22, 17, 16, 15, 10, 5, 6, 7, 2],
  [21, 16, 17, 18, 13, 8, 7, 6, 1],
]
const STOPS = [{ e: "🌴", ru: "к пальмам" }, { e: "🌉", ru: "к мосту" }, { e: "🦜", ru: "к попугаю" }, { e: "🗝️", ru: "к ключу" }]
const near = (a: number, b: number) => (Math.floor(a / SIDE) === Math.floor(b / SIDE) && Math.abs(a - b) === 1) || Math.abs(a - b) === SIDE

function Chest({ open }: { open: boolean }) {
  const line = { stroke: "#4a2c10", strokeWidth: 5, strokeLinejoin: "round" } as const
  return (
    <svg viewBox="0 0 160 130" className="mx-auto h-28" aria-hidden="true">
      {open && <><path d="M26 66 40 26h80l14 40z" fill="#ffd95a" opacity="0.55" />{[44, 62, 80, 98, 116].map((x, i) => <circle key={x} cx={x} cy={i % 2 ? 54 : 62} r="12" fill="#f6c02f" stroke="#a8740c" strokeWidth="4" />)}</>}
      <path d={open ? "M22 44C22 10 40 6 80 6s58 4 58 38z" : "M16 66c0-36 20-44 64-44s64 8 64 44z"} fill="#a5672f" transform={open ? "translate(0 -4)" : undefined} {...line} />
      <path d="M16 64h128v54q0 6-6 6H22q-6 0-6-6z" fill="#8a5122" {...line} />
      <path d="M36 64v60M124 64v60" stroke="#e0ab4a" strokeWidth="9" /><rect x="66" y="56" width="28" height="32" rx="6" fill="#f0be57" {...line} /><circle cx="80" cy="70" r="5" fill="#4a2c10" />
    </svg>
  )
}

/** An old map: only the squares with the called letter are safe; at the end the chest has a lock of letters */
export function Treasure({ play }: { play: LetterPlay }) {
  const [letters] = useState(() => lettersOf(play))
  const [maps] = useState(() => lettersOf(play).map((l, leg) => {
    const trail = TRAILS[leg % TRAILS.length], others = play.letters.filter((x) => x !== l.letter)
    const fill = stableShuffle(Array.from({ length: SIDE * SIDE }, (_, i) => ({ leg, i, ch: others[i % others.length] })))
    return { l, trail, stop: STOPS[leg % STOPS.length], cells: fill.map((f, i) => (trail.includes(i) ? l.letter : f.ch)) }
  }))
  const [leg, setLeg] = useState(-2)
  const [step, setStep] = useState(-1)
  const [slip, setSlip] = useState<{ cell: number; text: string } | null>(null)
  const [code, setCode] = useState(0)
  const [bad, setBad] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const n = maps.length, total = n + 1

  function go(k: number) { setLeg(k); setStep(-1); setSlip(null); setCode(0); setBad(null); setOpen(false); window.scrollTo({ top: 0 }) }

  if (leg === -2) return (
    <PlayFrame scene="map" title={play.title} progress={null}>
      <Cover kind="Поиск клада" title={play.title} text={play.intro} art={<span className="text-[120px] leading-none" aria-hidden="true">🗺️</span>}>
        <button type="button" className={sandBtn} onClick={() => go(-1)}>Развернуть карту</button>
      </Cover>
    </PlayFrame>
  )
  if (leg === -1) return <Meet play={play} scene="map" button="В путь" onNext={() => go(0)} />
  if (open) return <LetterEnd play={play} scene="map" title="Клад найден!" text="В сундуке золотые буквы. Теперь они твои навсегда!" onAgain={() => go(-2)} />

  if (leg >= n) {
    const lock = letters.map((l) => ({ l, w: l.words[l.words.length - 1] })), done = code >= n
    return (
      <PlayFrame scene="map" title={play.title} progress={(n + code / n) / total}>
        <div className="flex flex-1 items-center justify-center">
          <section className="lx-play-paper kids-pop w-full max-w-3xl rounded-[32px] p-5 text-center sm:p-8">
            <Chest open={done} />
            <p className="mt-2 text-[19px] font-semibold">{done ? "Щёлк! Замок открыт." : "Сундук закрыт на замок. С какой буквы начинается слово?"}</p>
            <ol dir="rtl" className="mt-4 flex justify-center gap-2 sm:gap-4" aria-label="Замок">
              {lock.map((x, i) => (
                <li key={x.l.letter} className={cn("flex w-[74px] flex-col items-center gap-1 rounded-2xl border-4 bg-[#f6dcb0] py-2 sm:w-28", i === code ? "border-[#8a4b12]" : i < code ? "border-[#1f8a4c]" : "border-transparent opacity-70")}>
                  <span className="text-[34px] leading-none sm:text-[46px]" aria-hidden="true">{x.w.emoji}</span><Glyph className="flex h-14 items-center text-[44px]">{i < code ? x.l.letter : "?"}</Glyph>
                </li>
              ))}
            </ol>
            {!done && <div className="mt-4"><Phrase key={code} say={lock[code].w} center auto translation="none" /></div>}
            {!done
              ? <div dir="rtl" className="mt-4 flex justify-center gap-3">{letters.map((l) => (
                  <button key={l.letter} type="button" aria-label={`Буква ${l.letter}`} onClick={() => { const ok = l === lock[code].l; chime(ok); setBad(ok ? null : l.letter); if (ok) setCode(code + 1) }}
                    className={cn("ds-press flex h-[72px] w-[72px] items-center justify-center rounded-2xl bg-[#dcecf8] sm:h-24 sm:w-24", bad === l.letter && "kids-shake opacity-60")}><Glyph className="text-[48px] sm:text-[60px]">{l.letter}</Glyph></button>))}</div>
              : <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={() => setOpen(true)}>Открыть сундук</button>}
            {bad && <p className="mt-3 text-[18px]" role="status">Это {letters.find((l) => l.letter === bad)?.name}. Послушай начало слова ещё раз.</p>}
          </section>
        </div>
      </PlayFrame>
    )
  }

  const map = maps[leg], here = map.trail[step], there = step === map.trail.length - 1
  function walk(cell: number) {
    if (there) return
    const next = map.trail[step + 1], ch = map.cells[cell]
    if (cell === next) { chime(true); setStep(step + 1); setSlip(null); return }
    if (map.trail.indexOf(cell) >= 0 && map.trail.indexOf(cell) <= step) return
    chime(false)
    const far = here === undefined ? cell < SIDE * (SIDE - 1) : !near(here, cell)
    setSlip({ cell, text: far ? (here === undefined ? "Начни с нижнего ряда карты." : "Слишком далеко! Шагай на соседнюю клетку.") : `Ой, болото! Это ${letters.find((l) => l.letter === ch)?.name}.` })
  }
  return (
    <PlayFrame scene="map" title={play.title} progress={(leg + (step + 1) / map.trail.length) / total}>
      <div className="grid flex-1 content-start items-center gap-4 lg:grid-cols-[2fr_3fr] lg:content-center">
        <section key={leg} className="lx-play-paper kids-pop rounded-[28px] p-4 sm:p-6">
          <p className="text-[18px] font-semibold">{there ? "Дошли! Назови букву и слово:" : `Иди ${map.stop.ru}. Наступай только на букву:`}</p>
          {there
            ? <div className="mt-2 flex items-center gap-5"><div className="text-center"><Glyph className="text-[70px]">{map.l.letter}</Glyph><p className="text-[18px] font-semibold">{map.l.name}</p></div><span className="text-[50px] leading-none" aria-hidden="true">{map.l.words[0].emoji}</span><Phrase say={map.l.words[0]} auto translation="shown" /></div>
            : <LetterName l={map.l} />}
          <p className="mt-2 min-h-7 text-[18px]" role="status">{slip?.text ?? (step < 0 ? "Начни снизу." : there ? "" : "Верно, дальше!")}</p>
          {there && <button type="button" className={cn(sandBtn, "mt-2 w-full")} onClick={() => go(leg + 1)}>{leg + 1 === n ? "К сундуку" : "Идти дальше"}</button>}
        </section>
        <div className="lx-play-parchment mx-auto w-full max-w-[560px] rounded-[28px] p-3 sm:p-5">
          <p className="grid grid-cols-5 gap-1.5 pb-1 text-center text-[34px] leading-none sm:gap-2" aria-hidden="true"><span style={{ gridColumn: map.trail[map.trail.length - 1] + 1 }}>{map.stop.e}</span></p>
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2" role="group" aria-label="Карта">
            {map.cells.map((ch, i) => {
              const walked = map.trail.slice(0, step + 1).includes(i)
              return (
                <button key={i} type="button" onClick={() => walk(i)} aria-label={`Клетка с буквой ${ch}`}
                  className={cn("relative flex aspect-square items-center justify-center rounded-xl border-2 border-dashed text-[#3b2410]", walked ? "border-solid border-[#1f8a4c] bg-[#cdeec5]" : "border-[#a97a3e] bg-[#fff3d6]", slip?.cell === i && "kids-shake !bg-[#e9b8a6]")}>
                  <Glyph className="text-[34px] sm:text-[50px]">{ch}</Glyph>
                  {i === here && <span className="absolute -right-1 -top-2 text-[26px] leading-none sm:text-[32px]" aria-hidden="true">🧭</span>}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </PlayFrame>
  )
}
