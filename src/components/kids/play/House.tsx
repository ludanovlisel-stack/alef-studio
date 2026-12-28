"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import type { HousePlay } from "@/lib/mission-play"
import { chime } from "../sound"
import { Choices, paper, Slip, Speaker, Task, useGain, Words } from "./mission"
import { Art, Cover, Finish, Phrase, PlayFrame, sandBtn } from "./shared"

/** A house cut open: the family says whose thing it is and where it goes, then asks where everything is */
export function House({ play }: { play: HousePlay }) {
  const jobs = play.jobs.length, total = jobs + play.asks.length
  const [at, setAt] = useState(-2) // -2 cover, -1 words, then the things, then the questions, then the end
  const [done, setDone] = useState(false)
  const [slip, setSlip] = useState("")
  const [clean, setClean] = useState(true)
  const gain = useGain()
  const job = play.jobs[at], ask = play.asks[at - jobs]
  const pic = (he: string) => play.words.find((w) => w.he === he)?.emoji
  const put = play.jobs.slice(0, Math.max(0, at + (done && job ? 1 : 0)))

  function go(n: number) { setAt(n); setDone(false); setSlip(""); setClean(true); window.scrollTo({ top: 0 }) }
  function place(room: string) {
    if (!job || done) return
    if (room === job.room) { chime(true); gain(clean); setDone(true); setSlip("") } else { chime(false); setClean(false); setSlip("Эта вещь живёт в другой комнате. Подумай, кто говорит и чья она.") }
  }

  if (at === -2) return (
    <PlayFrame scene="house" title={play.title} progress={null}>
      <Cover kind="Помощь по дому" title={play.title} text={play.intro} art={<Art name="home" className="h-48 sm:h-60" />}><button type="button" className={sandBtn} onClick={() => go(-1)}>Войти в дом</button></Cover>
    </PlayFrame>
  )
  if (at === -1) return <PlayFrame scene="house" title={play.title} progress={0}><Words words={play.words} go="За уборку!" onNext={() => go(0)} /></PlayFrame>
  if (!job && !ask) return (
    <PlayFrame scene="house" title={play.title} progress={1}>
      <Finish title="Обед готов!" text={play.end.ru} onAgain={() => go(-2)}>
        <p className="mt-3 text-[56px] leading-none" aria-hidden="true">👵👴👧👦🍲</p>
        <div className="mt-3 flex justify-center"><Phrase say={play.end.line} center auto /></div>
      </Finish>
    </PlayFrame>
  )

  const next = <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={() => go(at + 1)}>{at + 1 === jobs ? "Всё на местах! Кто что ищет?" : at + 1 === total ? "К столу!" : "Дальше"}</button>
  return (
    <PlayFrame scene="house" title={play.title} progress={at / total}>
      <div className="grid flex-1 items-center gap-4 lg:grid-cols-2 lg:gap-6">
        <section key={at} className={cn(paper, "max-lg:p-4")} aria-live="polite">
          {job && (
            <>
              <Speaker name={job.who} emoji={job.emoji}><Phrase say={job.line} auto /></Speaker>
              {done ? next : <Task><span className="flex items-center gap-3"><span className="text-[44px] leading-none" aria-hidden="true">{pic(job.thing)}</span>В какую комнату это отнести?</span></Task>}
            </>
          )}
          {ask && (
            <>
              <Speaker name={ask.who} emoji={ask.emoji}><Phrase say={ask.line} auto /></Speaker>
              {done ? <><div className="mt-4 rounded-2xl bg-[#d9f5e2] px-4 py-3"><Phrase say={ask.replies.find((r) => r.correct)!} translation="shown" /></div>{next}</> : <Choices ask="Найди вещь в доме и ответь" items={ask.replies} onRight={() => setDone(true)} />}
            </>
          )}
          <Slip>{slip}</Slip>
        </section>
        <div className="mx-auto w-full max-w-[560px]">
          <svg viewBox="0 0 400 62" className="block w-full" aria-hidden="true"><path d="M200 4 396 60H4z" fill="#b5532f" stroke="#7d3519" strokeWidth="4" strokeLinejoin="round" /><circle cx="200" cy="38" r="12" fill="#ffe6a8" stroke="#7d3519" strokeWidth="4" /></svg>
          <ul className="grid grid-cols-2 gap-1.5 rounded-b-2xl bg-[#7d3519] p-1.5" aria-label="Комнаты">
            {play.rooms.map((r) => {
              const here = put.filter((j) => j.room === r.id)
              return (
                <li key={r.id}>
                  <button type="button" disabled={!job || done} onClick={() => place(r.id)} aria-label={`${r.name.ru}${here.length ? `: ${here.map((j) => play.words.find((w) => w.he === j.thing)?.ru).join(", ")}` : ""}`} style={{ backgroundColor: r.color }}
                    className={cn("flex h-[104px] w-full flex-col justify-between rounded-lg p-2 text-[#2b1d12] sm:h-[132px]", job && !done && "ds-press")}>
                    <span lang="he" dir="rtl" className="block w-full text-center font-hebrew text-[16px] font-semibold leading-tight sm:text-[20px]">{r.name.he}</span>
                    <span className="flex w-full items-end justify-between leading-none"><span className="text-[40px] sm:text-[52px]" aria-hidden="true">{r.emoji}</span><span className="flex gap-1 text-[28px] sm:text-[36px]" aria-hidden="true">{here.map((j) => <span key={j.thing} className="kids-pop">{pic(j.thing)}</span>)}</span></span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </PlayFrame>
  )
}
