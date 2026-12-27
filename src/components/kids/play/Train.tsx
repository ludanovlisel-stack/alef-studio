"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { stableShuffle } from "@/lib/shuffle"
import { lettersOf, type LetterPlay, type PlayLetter } from "@/lib/kids-play"
import { chime } from "../sound"
import { Glyph, LetterEnd } from "./letters"
import { Cover, Listen, Phrase, PlayFrame, sandBtn } from "./shared"

const CARS = ["#c2503c", "#0c4a75", "#2f7a45", "#8a4b12", "#7a3f86"]
const PER_STOP = 6, GAPS = 6

function Car({ letter, i, fresh = false }: { letter: string | null; i: number; fresh?: boolean }) {
  return (
    <li className={cn("flex w-[52px] flex-col items-center sm:w-[76px]", fresh && "lx-play-roll")}>
      <span className={cn("flex h-14 w-full items-center justify-center rounded-lg border-4 sm:h-[76px]", letter ? "border-[#2b1d12]/40 text-white" : "border-dashed border-[#2b1d12] bg-[#fff] text-[#2b1d12]")} style={letter ? { backgroundColor: CARS[i % CARS.length] } : undefined}>
        <Glyph className="text-[34px] sm:text-[48px]">{letter ?? "?"}</Glyph>
      </span>
      <span className="flex w-full justify-around" aria-hidden="true">{[0, 1].map((k) => <span key={k} className="h-4 w-4 rounded-full border-4 border-[#2b1d12] bg-[#f3e2c0]" />)}</span>
    </li>
  )
}
/** Hebrew goes from right to left, and so does the train: the engine is on the right, the first letter right behind it */
function Rails({ children, engine = true }: { children: React.ReactNode; engine?: boolean }) {
  return (
    <div className="rounded-[28px] bg-[#fff8ea]/90 px-3 pb-4 pt-5 shadow-lg">
      <ol dir="rtl" className="flex flex-wrap items-end justify-start gap-x-1 gap-y-4 border-b-[6px] border-double border-[#6b4a2a] pb-1 sm:gap-x-2" aria-label="Поезд">
        {engine && <li className="text-[56px] leading-none sm:text-[78px]" aria-label="Паровоз"><span aria-hidden="true" className="inline-block -scale-x-100">🚂</span></li>}
        {children}
      </ol>
    </div>
  )
}

/** The whole alphabet is a train: the cars are put on in order, then the lost ones are found by their neighbours */
export function Train({ play }: { play: LetterPlay }) {
  const [letters] = useState(() => lettersOf(play))
  const [gaps] = useState(() => {
    const n = letters.length, inner = Array.from({ length: Math.max(0, n - 2) }, (_, i) => i + 1)
    return stableShuffle(inner).slice(0, GAPS).map((g) => {
      const from = Math.max(0, Math.min(g - 2, n - 5)), shown = letters.slice(from, from + 5)
      const wrong = stableShuffle(letters.filter((l) => !shown.includes(l)).map((l) => ({ g, ch: l.letter }))).slice(0, 2).map((x) => letters.find((l) => l.letter === x.ch)!)
      return { g, from, shown, options: stableShuffle([letters[g], ...wrong].map((l) => l.letter)).map((ch) => letters.find((l) => l.letter === ch)!) }
    })
  })
  const [at, setAt] = useState(-1)
  const [wrong, setWrong] = useState<string | null>(null)
  const [found, setFound] = useState(false)
  const n = letters.length, total = n + gaps.length
  function restart() { setAt(-1); setWrong(null); setFound(false); window.scrollTo({ top: 0 }) }

  if (at < 0) return (
    <PlayFrame scene="rail" title={play.title} progress={null}>
      <Cover kind="Алфавит по порядку" title={play.title} text={play.intro} art={<span className="inline-block -scale-x-100 text-[120px] leading-none" aria-hidden="true">🚂</span>}>
        <button type="button" className={sandBtn} onClick={() => setAt(0)}>Прицеплять вагоны</button>
      </Cover>
    </PlayFrame>
  )
  if (at >= total) return <LetterEnd play={play} scene="rail" title="Поезд прибыл!" text={`Все буквы на месте, их ${n}. Спой алфавит от начала до конца!`} onAgain={restart} />

  if (at < n) {
    const next = letters[at], before = letters[at - 1]
    const stop = Math.floor(at / PER_STOP), yard = stableShuffle(letters.slice(stop * PER_STOP, (stop + 1) * PER_STOP).map((l) => l.letter), true)
    const other = letters.find((l) => l.letter === wrong)
    return (
      <PlayFrame scene="rail" title={play.title} progress={at / total}>
        <div className="grid flex-1 content-center gap-5">
          <section className="lx-play-paper rounded-[28px] p-4 text-center sm:p-5">
            <p className="text-[18px] font-semibold">{before ? `За вагоном ${before.name} едет:` : "Первым едет вагон:"}</p>
            <div key={at} className="flex items-center justify-center gap-3"><Listen he={next.nameHe} auto /><strong className="font-display text-[38px] font-semibold leading-tight">{next.name}</strong></div>
            <div className="mt-3 flex flex-wrap justify-center gap-3" role="group" aria-label="Вагоны на станции">
              {yard.map((ch) => {
                const on = letters.findIndex((l) => l.letter === ch) < at
                return <button key={ch} type="button" disabled={on} aria-label={`Вагон ${ch}`} onClick={() => { const ok = ch === next.letter; chime(ok); setWrong(ok ? null : ch); if (ok) setAt(at + 1) }}
                  className={cn("ds-press flex h-[76px] w-[76px] items-center justify-center rounded-2xl bg-[#dcecf8] sm:h-24 sm:w-24", on && "invisible", wrong === ch && "kids-shake opacity-60")}><Glyph className="text-[50px] sm:text-[62px]">{ch}</Glyph></button>
              })}
            </div>
            <p className="mt-2 min-h-7 text-[17px]" role="status">{other ? `Это ${other.name}. Его черёд ещё не пришёл.` : `Вагонов: ${at} из ${n}`}</p>
          </section>
          <Rails>{letters.slice(0, at).map((l, i) => <Car key={l.letter} letter={l.letter} i={i} fresh={i === at - 1} />)}</Rails>
        </div>
      </PlayFrame>
    )
  }

  const gap = gaps[at - n], lost: PlayLetter = letters[gap.g]
  return (
    <PlayFrame scene="rail" title={play.title} progress={at / total}>
      <div key={at} className="grid flex-1 content-center gap-5">
        <Rails engine={gap.from === 0}>{gap.shown.map((l, i) => <Car key={l.letter} letter={l === lost && !found ? null : l.letter} i={gap.from + i} fresh={l === lost && found} />)}</Rails>
        <section className="lx-play-paper kids-pop mx-auto w-full max-w-2xl rounded-[28px] p-5 text-center">
          <p className="text-[19px] font-semibold">{found ? "Поезд снова целый! Назови букву и слово:" : "Один вагон отцепился. Какой?"}</p>
          {found
            ? <div className="mt-2 flex flex-wrap items-center justify-center gap-5"><strong className="font-display text-[34px] font-semibold">{lost.name}</strong><span className="text-[52px] leading-none" aria-hidden="true">{lost.words[0].emoji}</span><Phrase say={lost.words[0]} auto translation="shown" /></div>
            : <div className="mt-3 flex justify-center gap-4">{gap.options.map((l) => (
                <button key={l.letter} type="button" aria-label={`Вагон ${l.letter}`} onClick={() => { const ok = l === lost; chime(ok); setWrong(ok ? null : l.letter); if (ok) setFound(true) }}
                  className={cn("ds-press flex h-24 w-24 items-center justify-center rounded-2xl bg-[#dcecf8]", wrong === l.letter && "kids-shake opacity-60")}><Glyph className="text-[62px]">{l.letter}</Glyph></button>))}</div>}
          {wrong && !found && <p className="mt-3 text-[18px]" role="status">Нет, это {letters.find((l) => l.letter === wrong)?.name}. Назови алфавит по порядку!</p>}
          {found && <button type="button" className={cn(sandBtn, "mt-4 w-full")} onClick={() => { setAt(at + 1); setFound(false); setWrong(null); window.scrollTo({ top: 0 }) }}>{at + 1 === total ? "Поехали!" : "Дальше"}</button>}
        </section>
      </div>
    </PlayFrame>
  )
}
