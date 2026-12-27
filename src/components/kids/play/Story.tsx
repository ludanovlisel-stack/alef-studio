"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { stableShuffle } from "@/lib/shuffle"
import type { StoryPlay } from "@/lib/kids-play"
import { chime } from "../sound"
import { Art, choiceTone, Cover, Finish, Fox, Phrase, PlayFrame, sandBtn } from "./shared"

/** A tale told page by page: the child guesses who came by the Hebrew line, speaks for the hero, then tells it all again */
export function Story({ play }: { play: StoryPlay }) {
  const [at, setAt] = useState(-2) // -2 cover, -1 meeting the guests, pages, then the retelling, then the end
  const [met, setMet] = useState(false)
  const pages = play.pages
  // in a tale with other words too (family, love) the wrong pictures are only of those who can answer
  const callers = pages.flatMap((p) => p.task.kind === "guess" ? [p.task.answer] : [])
  const guests = play.words.length > 7 ? play.words.filter((w) => callers.includes(w.he)) : play.words
  const word = (he: string) => play.words.find((w) => w.he === he)
  const page = pages[at]
  const next = () => { setMet(false); setAt(at + 1); chime(true); window.scrollTo({ top: 0 }) }
  const progress = at < 0 ? null : Math.min(1, (at + 1) / (pages.length + 1))

  if (at === -2) return (
    <PlayFrame scene="tale" title={play.title} progress={null}>
      <Cover kind="Сказка" title={play.title} text="Слушай сказку, угадывай, кто это, и говори за лисёнка." art={<Fox className="h-52 sm:h-64" />}>
        <button type="button" className={sandBtn} onClick={next}>Открыть сказку</button>
      </Cover>
    </PlayFrame>
  )
  if (at === -1) return (
    <PlayFrame scene="tale" title={play.title} progress={0}>
      <div className="flex flex-1 items-center justify-center">
        <div className="lx-play-paper kids-pop w-full max-w-4xl rounded-[32px] p-5 text-center sm:p-9">
          <h2 className="font-display text-[30px] leading-tight">Кто живёт в этой сказке?</h2>
          <p className="mt-2 text-[18px]">Назови каждого на иврите. Они тебе ещё встретятся!</p>
          <ul className={cn("mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3", play.words.length > 6 && "lg:grid-cols-5")}>
            {play.words.map((w) => (
              <li key={w.he} className="flex flex-col items-center rounded-3xl bg-[#dcecf8] px-2 py-3">
                <span className="text-[52px] leading-none sm:text-[64px]" aria-hidden="true">{w.emoji}</span>
                <Phrase say={w} center translation="none" />
              </li>
            ))}
          </ul>
          <button type="button" className={cn(sandBtn, "mt-6")} onClick={next}>Начать сказку</button>
        </div>
      </div>
    </PlayFrame>
  )
  if (at === pages.length) return <PlayFrame scene="tale" title={play.title} progress={progress}><Retell play={play} onDone={next} /></PlayFrame>
  if (!page) return (
    <PlayFrame scene="tale" title={play.title} progress={1}>
      <Finish title="Вот и сказке конец!" text="Теперь эту сказку можешь рассказать ты." onAgain={() => setAt(-2)}>
        <p className="mt-4 text-[44px] leading-tight" aria-hidden="true">{play.words.map((w) => w.emoji).join(" ")}</p>
      </Finish>
    </PlayFrame>
  )

  const task = page.task
  const here = task.kind === "guess" && met ? [...page.here, task.answer] : page.here
  return (
    <PlayFrame scene="tale" title={play.title} progress={progress}>
      <div key={at} className="grid flex-1 items-center gap-5 lg:grid-cols-[1.1fr_1fr]">
        <Scene art={page.art} here={here.map((he) => word(he)?.emoji ?? "")} shake={page.shake} />
        <div className="lx-play-paper kids-pop rounded-[32px] p-5 sm:p-7">
          <p className="text-pretty text-[20px] leading-relaxed sm:text-[22px]">{page.ru}</p>
          {page.lines.map((l, i) => (
            <div key={i} className="mt-4 border-s-4 border-[#e2ad6c] ps-4">
              <p className="text-[15px] font-semibold text-[#8a4b12]">{l.who}</p>
              <Phrase say={l} big={page.lines.length === 1} translation={task.kind === "guess" && !met ? "none" : "ask"} />
            </div>
          ))}
          {task.kind === "guess" && <Guess words={guests} answer={task.answer} met={met} onRight={() => setMet(true)} />}
          {task.kind === "say" && <p className="mt-5 rounded-2xl bg-[#f6e3c3] px-4 py-3 text-[18px] font-semibold">Скажи это громко, за лисёнка!</p>}
          {(task.kind !== "guess" || met) && <button type="button" className={cn(sandBtn, "mt-6 w-full")} onClick={next}>{task.kind === "say" ? "Готово!" : "Что было дальше?"}</button>}
        </div>
      </div>
    </PlayFrame>
  )
}

/** The place with everybody who is already there; a newcomer walks in */
function Scene({ art, here, shake }: { art: StoryPlay["pages"][number]["art"]; here: string[]; shake?: boolean }) {
  return (
    <div className="lx-play-isle flex flex-col items-center">
      <Art name={art} className={cn("h-36 sm:h-64 lg:h-80", shake && "lx-play-quake")} />
      <div className="-mt-5 flex flex-wrap items-end justify-center gap-1 sm:-mt-9">
        <Fox className="h-24 sm:h-36" />
        {here.map((e) => <span key={e} className={cn("lx-play-in text-[50px] leading-none drop-shadow-lg", here.length > 4 ? "sm:text-[56px]" : "sm:text-[72px]")} aria-hidden="true">{e}</span>)}
      </div>
    </div>
  )
}

function Guess({ words, answer, met, onRight }: { words: StoryPlay["words"]; answer: string; met: boolean; onRight: () => void }) {
  const [wrong, setWrong] = useState<string[]>([])
  const right = words.find((w) => w.he === answer)
  const [options] = useState(() => right ? stableShuffle([right, ...stableShuffle(words.filter((w) => w.he !== answer)).slice(0, 2)]) : [])
  function choose(he: string) {
    if (met || wrong.includes(he)) return
    if (he === answer) { chime(true); onRight() } else { setWrong([...wrong, he]); chime(false) }
  }
  return (
    <div className="mt-5">
      <p className="text-[19px] font-semibold" aria-live="polite">{met && right ? `Это ${right.ru}!` : "Кто это?"}</p>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {options.map((w, i) => (
          <button key={w.he} type="button" onClick={() => choose(w.he)} aria-label={`Картинка ${i + 1}: ${w.ru}`}
            className={cn("ds-press flex aspect-square max-h-32 w-full items-center justify-center rounded-3xl border-4 bg-[#dcecf8] text-[56px] leading-none", choiceTone(met && w.he === answer ? "right" : wrong.includes(w.he) ? "wrong" : null))}>
            {w.emoji}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Who came first? The child puts the guests in order, then tells the tale by the row of pictures */
function Retell({ play, onDone }: { play: StoryPlay; onDone: () => void }) {
  const order = play.pages.flatMap((p) => p.task.kind === "guess" ? [p.task.answer] : [])
  const [cards] = useState(() => stableShuffle(order, true))
  const [placed, setPlaced] = useState<string[]>([])
  const [bad, setBad] = useState<string | null>(null)
  const emoji = (he: string) => play.words.find((w) => w.he === he)
  const ready = placed.length === order.length
  function put(he: string) {
    if (order[placed.length] === he) { setPlaced([...placed, he]); chime(true) }
    else { setBad(he); chime(false); setTimeout(() => setBad(null), 600) }
  }
  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="lx-play-paper w-full max-w-3xl rounded-[32px] p-6 text-center sm:p-9">
        <h2 className="font-display text-[30px] leading-tight">{ready ? "Расскажи всю сказку" : "Кто был первым?"}</h2>
        <p className="mt-2 text-[18px]">{ready ? "Веди пальцем по картинкам и говори на иврите: кто это был и что сказал лисёнок." : "Нажимай на картинки по порядку."}</p>
        <ol className="mt-6 flex flex-wrap justify-center gap-3">
          {order.map((he, i) => (
            <li key={he} className={cn("flex h-24 w-20 flex-col items-center justify-center rounded-2xl border-2 sm:w-24", placed[i] ? "border-[#1f8a4c] bg-[#d9f5e2]" : "border-dashed border-[#b98d55]")}>
              {placed[i] ? <><span className="kids-pop text-[40px] leading-none" aria-hidden="true">{emoji(he)?.emoji}</span><span className="mt-1 font-hebrew text-[18px] font-semibold" lang="he" dir="rtl">{he}</span></> : <span className="text-title font-semibold text-[#8a4b12]">{i + 1}</span>}
            </li>
          ))}
        </ol>
        {ready
          ? <button type="button" className={cn(sandBtn, "mt-7")} onClick={onDone}>Готово!</button>
          : <div className="mt-7 flex flex-wrap justify-center gap-3">
              {cards.filter((he) => !placed.includes(he)).map((he) => (
                <button key={he} type="button" onClick={() => put(he)} aria-label={emoji(he)?.ru} className={cn("ds-press flex h-20 w-20 items-center justify-center rounded-3xl bg-[#dcecf8] text-[44px]", bad === he && "kids-shake")}>{emoji(he)?.emoji}</button>
              ))}
            </div>}
      </div>
    </div>
  )
}
