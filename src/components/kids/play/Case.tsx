"use client"

import { useContext, useState } from "react"
import { cn } from "@/lib/utils"
import { stableShuffle } from "@/lib/shuffle"
import { culprit, fits, type CasePlay, type Suspect } from "@/lib/kids-play"
import { chime } from "../sound"
import { Art, choiceTone, Cover, Finish, Phrase, PlayContext, PlayFrame, sandBtn } from "./shared"

/** A case: choose what to ask in Hebrew, understand the answer, cross out everybody it doesn't fit */
export function Case({ play }: { play: CasePlay }) {
  const [at, setAt] = useState(-2) // -2 cover, -1 the suspects, then clues, then the accusation, then the end
  const [heard, setHeard] = useState(false)
  const [wrong, setWrong] = useState<string[]>([])
  const [out, setOut] = useState<string[]>([])
  const [note, setNote] = useState("")
  const clue = play.clues[at]
  const answer = culprit(play)
  const word = (he: string) => play.words.find((w) => w.he === he)
  const left = play.suspects.filter((s) => !out.includes(s.name))
  const toCross = clue && heard ? left.filter((s) => !fits(s, clue)) : []
  const accusing = at === play.clues.length

  function go(n: number) { setAt(n); setHeard(false); setWrong([]); setNote(""); window.scrollTo({ top: 0 }) }
  function ask(he: string, ok: boolean) {
    if (heard) return
    if (ok) { setHeard(true); chime(true) } else if (!wrong.includes(he)) { setWrong([...wrong, he]); chime(false) }
  }
  function tap(s: Suspect) {
    if (accusing) {
      if (s.name === answer.name) { chime(true); go(at + 1) } else { chime(false); setNote(`Нет, это не ${s.name}. Проверь улики.`) }
      return
    }
    if (!clue || !heard) return
    if (toCross.includes(s)) { setOut([...out, s.name]); setNote(""); chime(true) }
    else { chime(false); setNote(`${s.name} подходит под улику. Перечитай ответ.`) }
  }

  if (at === -2) return (
    <PlayFrame scene="case" title={play.title} progress={null}>
      <Cover kind="Детектив" title={play.title} text={play.story} art={<Art name="birthday" className="h-52 sm:h-60" />}>
        <button type="button" className={sandBtn} onClick={() => go(-1)}>Взяться за дело</button>
      </Cover>
    </PlayFrame>
  )
  if (at > play.clues.length) return (
    <PlayFrame scene="case" title={play.title} progress={1}>
      <Finish title="Дело раскрыто!" text={play.ending.ru} onAgain={() => { setOut([]); go(-2) }}>
        <p className="mt-3 text-[84px] leading-none" aria-hidden="true">{answer.emoji}</p>
        <div className="mt-2 flex justify-center"><Phrase say={play.ending.line} center /></div>
        <div className="mt-5 rounded-2xl bg-[#f6e3c3] p-4 text-start">
          <p className="text-[18px] font-semibold">Расскажи на иврите, как ты его нашёл:</p>
          <ul className="mt-2 space-y-1">{play.clues.map((c, i) => <li key={i} className="flex items-center gap-3 text-[18px]"><span aria-hidden="true" className="text-[28px]">{word(c.trait)?.emoji}</span>{c.answer.ru}</li>)}</ul>
        </div>
      </Finish>
    </PlayFrame>
  )

  return (
    <PlayFrame scene="case" title={play.title} progress={(at + 1) / (play.clues.length + 1)}>
      <div className="grid flex-1 items-start gap-5 lg:grid-cols-[1fr_1.05fr] lg:items-center">
        <section className="lx-play-paper rounded-[28px] p-5 sm:p-7" aria-live="polite">
          {at === -1 && (
            <>
              <h2 className="font-display text-[28px] leading-tight">Подозреваемые</h2>
              <p className="mt-2 text-[18px]">Рассмотри каждого. Назови на иврите, что у него есть:</p>
              <ul className="mt-4 grid gap-x-5 gap-y-1 sm:grid-cols-2">
                {play.words.map((w) => <li key={w.he} className="flex items-center gap-3"><span className="text-[34px]" aria-hidden="true">{w.emoji}</span><Phrase say={w} translation="none" /></li>)}
              </ul>
              <button type="button" className={cn(sandBtn, "mt-6 w-full")} onClick={() => go(0)}>Искать улики</button>
            </>
          )}
          {clue && (
            <div key={at} className="kids-pop">
              <div className="flex items-center gap-4">
                <Art name={clue.art} className="h-24 w-32 shrink-0 sm:h-28 sm:w-36" />
                <div><p className="text-[15px] font-semibold text-[#8a4b12]">Улика {at + 1} из {play.clues.length}</p><h2 className="font-display text-[26px] leading-tight">{clue.place}</h2><p className="mt-1 text-[17px]">Свидетель: {clue.witness}</p></div>
              </div>
              {!heard && (
                <>
                  <p className="mt-5 text-[19px] font-semibold">{clue.ask}</p>
                  <Questions key={at} items={clue.questions} wrong={wrong} onPick={ask} />
                </>
              )}
              {heard && (
                <>
                  <div className="mt-5 border-s-4 border-[#e2ad6c] ps-4"><p className="text-[15px] font-semibold text-[#8a4b12]">{clue.witness}</p><Phrase say={clue.answer} big /></div>
                  {toCross.length
                    ? <p className="mt-4 rounded-2xl bg-[#f6e3c3] px-4 py-3 text-[18px] font-semibold">Вычеркни всех, кто не подходит. Ещё {toCross.length}</p>
                    : <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={() => go(at + 1)}>{at + 1 < play.clues.length ? "К следующей улике" : "Назвать виновного"}</button>}
                </>
              )}
            </div>
          )}
          {accusing && (
            <>
              <h2 className="font-display text-[28px] leading-tight">Кто это сделал?</h2>
              <p className="mt-2 text-[18px]">Улики в твоём блокноте. Нажми на виновного.</p>
              <ul className="mt-4 space-y-2">{play.clues.map((c, i) => <li key={i} className="border-s-4 border-[#e2ad6c] ps-4"><Phrase say={c.answer} /></li>)}</ul>
            </>
          )}
          {note && <p className="mt-4 text-[17px] font-semibold text-[#a3341f]">{note}</p>}
        </section>

        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Подозреваемые">
          {play.suspects.map((s) => {
            const gone = out.includes(s.name)
            const live = !gone && (accusing || toCross.length > 0)
            return (
              <li key={s.name}>
                <button type="button" disabled={!live} onClick={() => tap(s)} aria-label={`${s.name}: ${s.traits.map((t) => word(t)?.ru).join(", ")}${gone ? " — вычеркнут" : ""}`}
                  className={cn("lx-play-paper relative flex w-full flex-col items-center rounded-3xl border-4 border-transparent px-2 py-3", live && "ds-press !border-[#e2ad6c]", gone && "opacity-45 grayscale")}>
                  <span className="text-[52px] leading-none sm:text-[64px]" aria-hidden="true">{s.emoji}</span>
                  <span className="mt-1 text-[18px] font-semibold">{s.name}</span>
                  <span className="mt-1 flex gap-1.5 text-[28px] leading-none" aria-hidden="true">{s.traits.map((t) => <span key={t}>{word(t)?.emoji}</span>)}</span>
                  {gone && <span className="absolute inset-0 flex items-center justify-center text-[96px] leading-none text-[#a3341f]" aria-hidden="true">✕</span>}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </PlayFrame>
  )
}

function Questions({ items, wrong, onPick }: { items: CasePlay["clues"][number]["questions"]; wrong: string[]; onPick: (he: string, ok: boolean) => void }) {
  const { older } = useContext(PlayContext)
  const [mixed] = useState(() => stableShuffle(items))
  return (
    <div className="mt-3 space-y-3">
      {mixed.map((q) => (
        <button key={q.he} type="button" onClick={() => onPick(q.he, q.correct)}
          className={cn("ds-press flex min-h-16 w-full flex-col items-center justify-center rounded-2xl border-4 bg-[#dcecf8] px-4 py-2", choiceTone(wrong.includes(q.he) ? "wrong" : null))}>
          <span dir="rtl" lang="he" className="font-hebrew text-[28px] font-semibold leading-snug">{q.he}</span>
          {!older && <span className="text-body italic text-[#5b4634]">{q.translit}</span>}
          {wrong.includes(q.he) && <span className="text-body">Это значит: {q.ru}</span>}
        </button>
      ))}
    </div>
  )
}
