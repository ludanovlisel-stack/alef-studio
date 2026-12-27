"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { lettersOf, type LetterPlay } from "@/lib/kids-play"
import { chime } from "../sound"
import { Glyph, LetterEnd, LetterName, Meet, twice } from "./letters"
import { Cover, Listen, Phrase, PlayFrame, sandBtn } from "./shared"

const BRICKS = ["#f6c65b", "#f19a7d", "#9ad3b0", "#a9c6f2"]
const LEAN = [0, 7, -6, 4, -8, 6, -3, 5]

/** The right brick goes on top of the tower; when it is ready, the floors are named from the ground up */
export function Tower({ play }: { play: LetterPlay }) {
  const [letters] = useState(() => lettersOf(play))
  const [floors] = useState(() => twice(letters).map((l, i) => ({ l, w: i % 2 ? l.words[Math.floor(i / 4) % l.words.length] : null })))
  const [at, setAt] = useState(-2)
  const [wrong, setWrong] = useState<string | null>(null)
  const [read, setRead] = useState(0)
  const [ready, setReady] = useState(false)
  const n = floors.length, need = floors[at]
  const skin = (letter: string) => BRICKS[letters.findIndex((l) => l.letter === letter) % BRICKS.length]

  function start(n: number) { setAt(n); setWrong(null); setRead(0); setReady(false); window.scrollTo({ top: 0 }) }
  function put(letter: string) {
    if (letter === need.l.letter) { chime(true); setWrong(null); setAt(at + 1) } else { chime(false); setWrong(letter) }
  }
  function name(i: number) { if (i !== read) return; chime(true); setRead(read + 1) }

  if (at === -2) return (
    <PlayFrame scene="tale" title={play.title} progress={null}>
      <Cover kind="Стройка из букв" title={play.title} text={play.intro} art={<span className="text-[120px] leading-none" aria-hidden="true">🏗️</span>}>
        <button type="button" className={sandBtn} onClick={() => start(-1)}>На стройку</button>
      </Cover>
    </PlayFrame>
  )
  if (at === -1) return <Meet play={play} scene="tale" button="Строить башню" onNext={() => start(0)} />
  if (ready) return <LetterEnd play={play} scene="tale" title="Башня готова!" text="Она выше облаков, и каждый этаж ты знаешь по имени." onAgain={() => start(-2)} />

  const built = floors.slice(0, at), slip = letters.find((l) => l.letter === wrong)
  return (
    <PlayFrame scene="tale" title={play.title} progress={(at + read) / (n * 2)}>
      <div className="grid flex-1 grid-cols-[1fr_124px] items-end gap-4 sm:grid-cols-[3fr_2fr] lg:items-center">
        <section className="lx-play-paper self-start rounded-[28px] p-4 sm:p-6 lg:self-center">
          {need ? (
            <div key={at} className="kids-pop">
              <p className="text-[18px] font-semibold">Этаж {at + 1}. {need.w ? "Нужна буква, с которой начинается:" : "Нужен кубик с буквой:"}</p>
              <div className="mt-2">{need.w ? <><span className="text-[54px] leading-none" aria-hidden="true">{need.w.emoji}</span><Phrase say={need.w} auto translation="none" /></> : <LetterName l={need.l} />}</div>
              <div dir="rtl" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {letters.map((l) => (
                  <button key={l.letter} type="button" onClick={() => put(l.letter)} aria-label={`Кубик ${l.letter}`} style={{ backgroundColor: skin(l.letter) }}
                    className={cn("ds-press flex aspect-square max-h-28 w-full items-center justify-center rounded-2xl border-4 border-[#5b3a1c]", wrong === l.letter && "kids-shake opacity-60")}><Glyph className="text-[52px] text-[#1c130b]">{l.letter}</Glyph></button>
                ))}
              </div>
              {slip && <p className="mt-3 text-[18px]" role="status">Башня закачалась! Это {slip.name}.</p>}
            </div>
          ) : (
            <div className="kids-pop">
              <p className="text-[19px] font-semibold">{read < n ? "Поднимись на башню: называй этажи снизу вверх и нажимай на них." : "Ты на самом верху!"}</p>
              {read > 0 && <div key={read} className="mt-3 flex items-center gap-3" role="status"><Listen he={floors[read - 1].l.nameHe} auto /><Glyph className="text-[60px]">{floors[read - 1].l.letter}</Glyph><strong className="text-[24px] font-semibold">{floors[read - 1].l.name}</strong></div>}
              {read === n && <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={() => setReady(true)}>Ура!</button>}
            </div>
          )}
        </section>
        <div className="flex min-h-[470px] flex-col items-center justify-end sm:min-h-[560px]">
          {read === n && <span className="kids-pop text-[44px] leading-none" aria-hidden="true">🚩</span>}
          <ol className={cn("flex flex-col-reverse items-center", wrong && "lx-play-quake")} key={wrong ?? "still"} aria-label="Башня">
            {built.map((f, i) => (
              <li key={i} style={{ transform: `translateX(${LEAN[i % LEAN.length]}px)` }}>
                <button type="button" disabled={!!need || i !== read} aria-label={`Этаж ${i + 1}, буква ${f.l.letter}`} onClick={() => name(i)} style={{ backgroundColor: skin(f.l.letter) }}
                  className={cn("flex h-[52px] w-[104px] items-center justify-center rounded-xl border-4 sm:h-[62px] sm:w-[150px]", need && i === at - 1 && !wrong && "lx-play-land", !need && i === read ? "z-10 border-[#5b3a1c] outline-[5px] outline-[#fff]" : "border-[#5b3a1c]")}>
                  <Glyph className="text-[34px] text-[#1c130b] sm:text-[42px]">{f.l.letter}</Glyph>
                </button>
              </li>
            ))}
          </ol>
          <div className="h-5 w-full max-w-[220px] rounded-full bg-[#6d8f3f] shadow-lg" aria-hidden="true" />
        </div>
      </div>
    </PlayFrame>
  )
}
