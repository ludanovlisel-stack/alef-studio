"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { lettersOf, type LetterPlay } from "@/lib/kids-play"
import { chime } from "../sound"
import { Glyph, LetterEnd, Meet, wordsInTurn } from "./letters"
import { Cover, Listen, Phrase, PlayFrame, sandBtn } from "./shared"

const BAG = 3
const WALLS = ["#ffd9a8", "#bfe3f5", "#f9c3b8", "#cdeac0"], ROOFS = ["#c2503c", "#0c4a75", "#7a3f86", "#2f7a45"]

/** A street of letters: a parcel from the bag goes to the house of the letter its word starts with; then everybody is visited again by name */
export function Post({ play }: { play: LetterPlay }) {
  const [letters] = useState(() => lettersOf(play))
  const [mail] = useState(() => wordsInTurn(letters, 12))
  const [stage, setStage] = useState<"cover" | "meet" | "post" | "visit" | "end">("cover")
  const [sent, setSent] = useState<number[]>([])
  const [held, setHeld] = useState<number | null>(null)
  const [wrong, setWrong] = useState<string | null>(null)
  const [last, setLast] = useState<number | null>(null)
  const [guest, setGuest] = useState(0)
  const [opened, setOpened] = useState(false)
  const bag = mail.map((_, i) => i).filter((i) => !sent.includes(i)).slice(0, BAG)
  const host = letters[guest]

  function restart() { setStage("cover"); setSent([]); setHeld(null); setWrong(null); setLast(null); setGuest(0); setOpened(false); window.scrollTo({ top: 0 }) }
  function take(i: number) { setHeld(i); setWrong(null); setLast(null) }
  function deliver(letter: string) {
    if (held === null) return
    if (mail[held].l.letter === letter) { chime(true); setSent([...sent, held]); setLast(held); setHeld(null); setWrong(null) } else { chime(false); setWrong(letter) }
  }

  if (stage === "cover") return (
    <PlayFrame scene="shop" title={play.title} progress={null}>
      <Cover kind="Доставка писем" title={play.title} text={play.intro} art={<span className="text-[120px] leading-none" aria-hidden="true">📬</span>}>
        <button type="button" className={sandBtn} onClick={() => setStage("meet")}>Взять сумку</button>
      </Cover>
    </PlayFrame>
  )
  if (stage === "meet") return <Meet play={play} scene="shop" button="Разносить посылки" onNext={() => { setStage("post"); window.scrollTo({ top: 0 }) }} />
  if (stage === "end") return <LetterEnd play={play} scene="shop" title="Почта доставлена!" text="Каждая посылка попала в свой дом. Все соседи говорят тебе спасибо." onAgain={restart} />

  const total = mail.length + letters.length
  const slip = letters.find((l) => l.letter === wrong)
  const street = (
    <ul className="[direction:rtl] grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4" aria-label="Улица">
      {letters.map((l, i) => {
        const inside = sent.filter((k) => mail[k].l === l)
        const calls = stage === "visit" && l === host
        return (
          <li key={l.letter} className="[direction:ltr]">
            <button type="button" disabled={stage === "visit" || held === null} onClick={() => deliver(l.letter)} aria-label={`Дом с буквой ${l.letter}`}
              className={cn("block w-full rounded-t-[10px] text-[#2b1d12]", wrong === l.letter && "kids-shake", calls && "outline-4 outline-offset-4 outline-[#ffd48a]")}>
              <svg viewBox="0 0 200 70" preserveAspectRatio="none" className="block h-9 w-full sm:h-auto" aria-hidden="true"><path d="M100 4 196 66H4z" fill={ROOFS[i % 4]} stroke="#5b3a1c" strokeWidth="5" strokeLinejoin="round" /></svg>
              <span className="mx-[7%] flex flex-col items-center gap-1 border-x-4 border-b-4 border-[#5b3a1c] pb-2 pt-1.5 sm:pb-3 sm:pt-2" style={{ backgroundColor: WALLS[i % 4] }}>
                <Glyph className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-[#5b3a1c] bg-[#fff] text-[36px] sm:h-[76px] sm:w-[76px] sm:text-[48px]">{l.letter}</Glyph>
                <span className="flex min-h-7 flex-wrap items-center justify-center gap-1 text-[22px] sm:text-[26px] leading-none" aria-hidden="true">{inside.map((k) => <span key={k} className="kids-pop">{mail[k].w.emoji}</span>)}</span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )

  if (stage === "visit") return (
    <PlayFrame scene="shop" title={play.title} progress={(mail.length + guest) / total}>
      <div className="grid flex-1 content-center gap-5">
        <section key={guest} className="lx-play-paper kids-pop mx-auto w-full max-w-xl rounded-[28px] p-5 text-center">
          <p className="text-[19px] font-semibold">Постучи в дом и позови хозяина по имени. Как зовут эту букву?</p>
          <p className="mt-2"><Glyph className="text-[90px]">{host.letter}</Glyph></p>
          {opened && <div className="mt-2 flex items-center justify-center gap-3" role="status"><Listen he={host.nameHe} auto /><strong className="font-display text-[34px] font-semibold">{host.name}</strong></div>}
          <button type="button" className={cn(sandBtn, "mt-4 w-full")} onClick={() => { if (!opened) { setOpened(true); return } setOpened(false); if (guest + 1 === letters.length) setStage("end"); else setGuest(guest + 1) }}>{opened ? (guest + 1 === letters.length ? "Домой" : "К соседям") : "Позвали! Проверить"}</button>
        </section>
        {street}
      </div>
    </PlayFrame>
  )

  const now = held ?? last
  return (
    <PlayFrame scene="shop" title={play.title} progress={sent.length / total}>
      <div className="grid flex-1 content-center gap-5">
        <section className="lx-play-paper rounded-[28px] p-4 sm:p-5">
          <p className="text-[18px] font-semibold" role="status">{slip ? `В этом доме живёт ${slip.name}. Послушай слово ещё раз!` : held !== null ? "Послушай слово. С какой буквы оно начинается? Нажми на её дом." : last !== null ? "Доставлено! Скажи слово вслух и возьми следующую посылку." : "Выбери посылку из сумки."}</p>
          <div className="mt-3 grid items-center gap-4 sm:grid-cols-[auto_1fr]">
            <div className="flex flex-wrap gap-3" role="group" aria-label="Сумка почтальона">
              {bag.map((i) => (
                <button key={i} type="button" aria-pressed={held === i} aria-label={`Посылка: ${mail[i].w.ru}`} onClick={() => take(i)}
                  className={cn("ds-press relative flex h-20 w-24 items-center justify-center rounded-xl border-4 bg-[#e7bd84] text-[40px] leading-none", held === i ? "-translate-y-1 border-[#8a4b12] shadow-xl" : "border-[#c4935a]")}>
                  <span className="absolute inset-y-0 left-1/2 w-3 -translate-x-1/2 bg-[#c2503c]/45" aria-hidden="true" /><span className="relative rounded-lg bg-[#fff8ea] px-1.5 py-1" aria-hidden="true">{mail[i].w.emoji}</span>
                </button>
              ))}
              {!bag.length && <button type="button" className={sandBtn} onClick={() => setStage("visit")}>Пройти по домам</button>}
            </div>
            <div className="sm:min-h-[92px]">{now !== null && <Phrase key={now} say={mail[now].w} auto translation={held === null ? "shown" : "none"} />}</div>
          </div>
        </section>
        {street}
      </div>
    </PlayFrame>
  )
}
