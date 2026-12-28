"use client"

import { useContext, useState } from "react"
import { cn } from "@/lib/utils"
import { stableShuffle } from "@/lib/shuffle"
import type { KidsWord } from "@/lib/kids"
import type { Choice } from "@/lib/mission-play"
import { chime } from "../sound"
import { choiceTone, Phrase, PlayContext, sandBtn, useVoice } from "./shared"

/** Points for a step of a mission; outside a mission nothing happens */
export function useGain() {
  const { points } = useContext(PlayContext)
  return (clean: boolean) => points?.gain(clean)
}

/** The only word without an emoji of its own: a table */
const Table = () => <svg viewBox="0 0 48 40" className="h-9"><path d="M4 9h40v7H4z" fill="#b9753a" /><path d="M7 16h5v21H7zM36 16h5v21h-5z" fill="#8a5228" /><path d="M12 16h24v5H12z" fill="#9c6231" /></svg>

/** Before every mission: its words, to hear and to read */
export function Words({ words, go, onNext }: { words: KidsWord[]; go: string; onNext: () => void }) {
  return (
    <section className="lx-play-paper kids-pop mx-auto my-auto w-full max-w-4xl rounded-[28px] p-5 sm:p-7">
      <h2 className="font-display text-[28px] leading-tight">Слова миссии</h2>
      <p className="mt-1 text-[18px]">Прочитай каждое. Они встретятся тебе в игре.</p>
      <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-6 lg:grid-cols-3">
        {words.map((w) => <li key={w.he} className="flex items-start gap-3 max-sm:flex-col max-sm:gap-1 sm:items-center"><span className="flex h-11 w-12 shrink-0 items-center justify-center text-[36px] leading-none" aria-hidden="true">{w.emoji || <Table />}</span><div className="min-w-0"><Phrase say={w} translation="shown" /></div></li>)}
      </ul>
      <button type="button" className={cn(sandBtn, "mt-6 w-full")} onClick={onNext}>{go}</button>
    </section>
  )
}

/** Hebrew phrases to choose from: a wrong one shows what it means, the right one is heard */
export function Choices({ items, ask, onRight }: { items: Choice[]; ask: string; onRight: () => void }) {
  const { older } = useContext(PlayContext)
  const [mixed] = useState(() => stableShuffle(items))
  const [wrong, setWrong] = useState<string[]>([])
  const gain = useGain(), voice = useVoice()
  function pick(c: Choice) {
    if (c.correct) { chime(true); voice(c.he); gain(!wrong.length); onRight() } else if (!wrong.includes(c.he)) { chime(false); setWrong([...wrong, c.he]) }
  }
  return (
    <div className="mt-5">
      <p className="text-[19px] font-semibold">{ask}</p>
      <div className="mt-3 space-y-3">
        {mixed.map((c) => (
          <button key={c.he} type="button" onClick={() => pick(c)}
            className={cn("ds-press flex min-h-14 w-full flex-col items-center justify-center rounded-2xl border-4 bg-[#dcecf8] px-4 py-1.5", choiceTone(wrong.includes(c.he) ? "wrong" : null))}>
            <span dir="rtl" lang="he" className="font-hebrew text-[26px] font-semibold leading-snug">{c.he}</span>
            {!older && <span className="text-body italic text-[#5b4634]">{c.translit}</span>}
            {wrong.includes(c.he) && <span className="text-body">{c.ru}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Who speaks, with the face; the line itself is inside */
export function Speaker({ name, emoji, children }: { name: string; emoji: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4">
      <span className="lx-play-in text-[60px] leading-none sm:text-[76px]" aria-hidden="true">{emoji}</span>
      <div className="min-w-0 flex-1"><p className="text-[15px] font-semibold text-[#8a4b12]">{name}</p>{children}</div>
    </div>
  )
}

export const Task = ({ children }: { children: React.ReactNode }) => <p className="mt-4 rounded-2xl bg-[#f6e3c3] px-4 py-3 text-[18px] font-semibold">{children}</p>
export const Slip = ({ children }: { children: React.ReactNode }) => (children ? <p role="status" className="mt-3 text-[17px] font-semibold text-[#a3341f]">{children}</p> : null)
export const paper = "lx-play-paper kids-pop rounded-[28px] p-5 sm:p-7"
