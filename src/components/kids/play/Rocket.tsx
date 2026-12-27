"use client"

import { useContext, useRef, useState } from "react"
import { Minus, Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import { stableShuffle } from "@/lib/shuffle"
import { talkAudioKey } from "@/lib/talk"
import type { RocketPlay } from "@/lib/kids-play"
import type { KidsWord } from "@/lib/kids"
import { chime } from "../sound"
import { Cover, Finish, paperBtn, Phrase, PlayContext, PlayFrame, sandBtn } from "./shared"

/** The ship with what is loaded in its hold */
function Ship({ load, className }: { load: string[]; className?: string }) {
  return (
    <div className={cn("relative mx-auto h-[250px] w-[190px] sm:h-[400px] sm:w-[300px]", className)} role="img" aria-label={`В ракете: ${load.length}`}>
      <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <path d="M70 250 20 335l58-14zM230 250l50 85-58-14z" fill="#d8432f" />
        <path d="M118 338h64l-14 50-18-22-18 22z" fill="#f6b13d" />
        <path d="M150 6c62 50 92 120 92 200 0 56-12 100-26 134H84c-14-34-26-78-26-134C58 126 88 56 150 6z" fill="#fff8ea" />
        <path d="M150 6c30 24 52 53 67 86H83c15-33 37-62 67-86z" fill="#d8432f" />
        <circle cx="150" cy="134" r="26" fill="#8fd0ea" stroke="#0c4a75" strokeWidth="8" />
        <rect x="78" y="178" width="144" height="136" rx="22" fill="#dcecf8" stroke="#0c4a75" strokeWidth="5" />
      </svg>
      <div className="absolute inset-x-[28%] bottom-[23%] top-[46%] flex flex-wrap content-center items-center justify-center text-[19px] leading-none sm:text-[31px]" aria-hidden="true">
        {load.map((e, i) => <span key={i} className="kids-pop">{e}</span>)}
      </div>
    </div>
  )
}

/** The digits are mixed up: up from one, or down to the start of the engines */
function Count({ words, down, onDone }: { words: KidsWord[]; down: boolean; onDone: () => void }) {
  const { audio } = useContext(PlayContext)
  const order = down ? words.map((_, i) => words.length - i) : words.map((_, i) => i + 1)
  const [mixed] = useState(() => stableShuffle(order, true))
  const [done, setDone] = useState(0)
  const [bad, setBad] = useState<number | null>(null)
  const voice = useRef<HTMLAudioElement | null>(null)
  const last = done ? words[order[done - 1] - 1] : null
  function tap(n: number) {
    if (n !== order[done]) { chime(false); setBad(n); return }
    setBad(null); setDone(done + 1)
    const url = audio[talkAudioKey(words[n - 1].he)]
    if (!url) return chime(true)
    voice.current?.pause()
    voice.current = new Audio(url)
    void voice.current.play().catch(() => {})
  }
  return (
    <div className="lx-play-paper kids-pop mx-auto w-full max-w-2xl rounded-[28px] p-5 text-center sm:p-7">
      <h2 className="font-display text-[28px] leading-tight">{down ? "Обратный отсчёт" : "Проверка кнопок"}</h2>
      <p className="mt-1 text-[18px]">{down ? "Нажимай от большего к меньшему и считай вслух на иврите." : "Нажимай от одного до десяти и повторяй за командиром."}</p>
      <div className="mt-3 flex min-h-28 flex-col items-center justify-center" aria-live="polite">
        {last ? <><p className="font-hebrew text-[44px] font-semibold leading-tight" lang="he" dir="rtl">{last.he}</p><p className="text-[18px] italic text-[#5b4634]">{last.translit}</p></> : <p className="text-[54px] leading-none" aria-hidden="true">{down ? "🚀" : "👩‍🚀"}</p>}
      </div>
      <div className="mt-3 grid grid-cols-5 gap-2 sm:gap-3">
        {mixed.map((n) => {
          const off = order.indexOf(n) < done
          return <button key={n} type="button" disabled={off} onClick={() => tap(n)} className={cn("ds-press flex min-h-16 items-center justify-center rounded-2xl border-4 text-[28px] font-bold sm:min-h-20 sm:text-[34px]", off ? "border-[#1f8a4c] bg-[#d9f5e2]" : bad === n ? "kids-shake border-[#c2503c] bg-[#dcecf8]" : "border-transparent bg-[#dcecf8]")}>{n}</button>
        })}
      </div>
      {done === order.length && <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={onDone}>{down ? "Пуск!" : "Кнопки работают"}</button>}
    </div>
  )
}

/** Counting: buttons up from one, as many crates as the captain says, the countdown and the start */
export function Rocket({ play }: { play: RocketPlay }) {
  const [at, setAt] = useState(-1)
  const [n, setN] = useState(0)
  const [state, setState] = useState<"load" | "right" | "wrong">("load")
  const loads = play.cargo.length, total = loads + 3 // buttons, loads, countdown, start
  const cargo = play.cargo[at - 1]
  function go(k: number) { setAt(k); setN(0); setState("load"); window.scrollTo({ top: 0 }) }
  function check() { const ok = n === cargo.n; chime(ok); setState(ok ? "right" : "wrong") }

  if (at < 0) return (
    <PlayFrame scene="space" title={play.title} progress={null}>
      <Cover kind="Игра со счётом" title={play.title} text={play.intro} art={<span className="text-[120px] leading-none" aria-hidden="true">🚀</span>}>
        <button type="button" className={sandBtn} onClick={() => go(0)}>На космодром</button>
      </Cover>
    </PlayFrame>
  )
  if (at >= total) return (
    <PlayFrame scene="space" title={play.title} progress={1}>
      <Finish title="Ракета в космосе" text="Груз сосчитан верно, старт прошёл отлично. Командир говорит спасибо!" onAgain={() => go(-1)}>
        <p className="mt-4 text-[44px] leading-tight" aria-hidden="true">🌍 🌙 ⭐ 🪐</p>
      </Finish>
    </PlayFrame>
  )
  return (
    <PlayFrame scene="space" title={play.title} progress={at / total}>
      {at === 0 && <div className="flex flex-1 items-center"><Count key="up" words={play.words} down={false} onDone={() => go(1)} /></div>}
      {at === loads + 1 && <div className="flex flex-1 items-center"><Count key="down" words={play.words} down onDone={() => go(at + 1)} /></div>}
      {at === loads + 2 && (
        <div className="flex flex-1 flex-col items-center justify-end gap-6 overflow-hidden">
          <Ship load={play.cargo.map((c) => c.emoji)} className="lx-play-fly sm:h-[320px] sm:w-[240px]" />
          <div className="lx-play-paper w-full max-w-xl rounded-[28px] p-6 text-center">
            {play.end ? <Phrase say={play.end} big center auto /> : <p className="font-display text-[30px]">Полетели!</p>}
            <button type="button" className={cn(sandBtn, "mt-4 w-full")} onClick={() => go(at + 1)}>Ура!</button>
          </div>
        </div>
      )}
      {cargo && (
        <div key={at} className="grid flex-1 content-start items-center gap-4 lg:grid-cols-2 lg:content-center">
          <Ship load={Array.from({ length: n }, () => cargo.emoji)} />
          <section className="lx-play-paper kids-pop rounded-[28px] p-5 sm:p-7">
            <p className="text-[18px] font-semibold">{state === "right" ? "Верно! Сосчитай вслух ещё раз." : "Сколько нужно погрузить?"}</p>
            <div className="mt-2"><Phrase say={cargo.line} big auto translation={state === "right" ? "shown" : "none"} /></div>
            {state === "right"
              ? <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={() => go(at + 1)}>{at === loads ? "Всё погрузили" : "Следующий груз"}</button>
              : <>
                  <div className="mt-4 flex items-stretch gap-3">
                    <button type="button" aria-label="Убрать один" disabled={!n} onClick={() => { setN(n - 1); setState("load") }} className={cn(paperBtn, "min-h-20 w-20 shrink-0 rounded-3xl border-2 border-[#d9b98a] px-0 disabled:opacity-40")}><Minus className="h-7 w-7" aria-hidden="true" /></button>
                    <button type="button" aria-label="Погрузить один" disabled={n >= play.words.length} onClick={() => { setN(n + 1); setState("load") }} className="ds-press flex min-h-20 flex-1 items-center justify-center gap-3 rounded-3xl bg-[#dcecf8] text-[44px] leading-none disabled:opacity-40"><Plus className="h-7 w-7 text-[#0c4a75]" aria-hidden="true" />{cargo.emoji}</button>
                  </div>
                  <button type="button" disabled={!n} className={cn(sandBtn, "mt-4 w-full disabled:opacity-50")} onClick={check}>Готово</button>
                </>}
            {state === "wrong" && <p className="mt-4 text-[17px] font-semibold text-[#a3341f]" role="status">Командир назвал другое число. Послушай и сосчитай ещё раз.</p>}
          </section>
        </div>
      )}
    </PlayFrame>
  )
}
