"use client"

import { useState } from "react"
import { Lock as LockIcon, Minus, Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import type { Lock, QuestPlay } from "@/lib/mission-play"
import { chime } from "../sound"
import { paper, Slip, Task, useGain, Words } from "./mission"
import { Art, choiceTone, Cover, Finish, Phrase, PlayFrame, sandBtn } from "./shared"

/** Notes in Hebrew say where to look, and a lock at the end of every room asks about the room itself */
export function Quest({ play }: { play: QuestPlay }) {
  const [at, setAt] = useState(-2) // -2 cover, -1 words, then the rooms, then the end
  const [found, setFound] = useState(0)
  const [slip, setSlip] = useState("")
  const [clean, setClean] = useState(true)
  const gain = useGain()
  const room = play.rooms[at], note = room?.notes[found]

  function go(n: number) { setAt(n); setFound(0); setSlip(""); setClean(true); window.scrollTo({ top: 0 }) }
  function search(i: number) {
    if (!note) return
    if (i === note.at) { chime(true); gain(clean); setFound(found + 1); setSlip(""); setClean(true) } else { chime(false); setClean(false); setSlip(`Здесь пусто: ${room.things[i].ru}. Перечитай записку.`) }
  }

  if (at === -2) return (
    <PlayFrame scene="school" title={play.title} progress={null}>
      <Cover kind="Квест-комната" title={play.title} text={play.intro} art={<Art name="school" className="h-48 sm:h-60" />}><button type="button" className={sandBtn} onClick={() => go(-1)}>Идти по следам</button></Cover>
    </PlayFrame>
  )
  if (at === -1) return <PlayFrame scene="school" title={play.title} progress={0}><Words words={play.words} go="Взять записку" onNext={() => go(0)} /></PlayFrame>
  if (!room) return (
    <PlayFrame scene="school" title={play.title} progress={1}>
      <Finish title="Учитель нашёлся!" text={play.end.ru} onAgain={() => go(-2)}>
        <p className="mt-3 text-[64px] leading-none" aria-hidden="true">👨‍🏫🎂🎈</p>
        <div className="mt-3 flex justify-center"><Phrase say={play.end.line} center auto /></div>
      </Finish>
    </PlayFrame>
  )

  return (
    <PlayFrame scene="school" title={play.title} progress={(at + found / (room.notes.length + 1)) / play.rooms.length}>
      <div className="grid flex-1 items-center gap-4 lg:grid-cols-[1fr_1.35fr] lg:gap-6">
        <section key={`${at}-${note ? found : "lock"}`} className={cn(paper, "max-lg:p-4")} aria-live="polite">
          <p className="text-[15px] font-semibold text-[#8a4b12]">{room.name} · {note ? `записка ${found + 1} из ${room.notes.length}` : "замок"}</p>
          {note
            ? <><div className="mt-3 rotate-[-1deg] rounded-md bg-[#fff1a8] px-4 py-4 shadow-md"><Phrase say={note.line} big auto /></div><Task>Нажми в комнате туда, где искать</Task></>
            : <LockPanel lock={room.lock} last={at + 1 === play.rooms.length} onOpen={() => go(at + 1)} />}
          <Slip>{slip}</Slip>
        </section>
        <div className="lx-play-room relative aspect-[4/3] w-full overflow-hidden rounded-[28px] [container-type:inline-size]" data-look={room.look} role="group" aria-label={room.name}>
          {room.things.map((t, i) => {
            const k = room.notes.findIndex((n) => n.at === i), open = k >= 0 && k < found
            return (
              <button key={i} type="button" aria-label={t.ru} aria-disabled={!note} onClick={() => search(i)}
                className={cn("absolute flex min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 select-none items-center justify-center leading-none", note && "ds-press")}
                style={{ left: `${t.x}%`, top: `${t.y}%`, fontSize: `clamp(${Math.round(t.size * 0.55)}px, ${(t.size / 6.4).toFixed(1)}cqw, ${Math.round(t.size * 1.15)}px)` }}>
                <span aria-hidden="true">{t.emoji}</span>
                {open && <span aria-hidden="true" className="kids-pop absolute -end-1 -top-1 flex h-7 w-7 items-center justify-center rounded-md bg-[#fff1a8] font-hebrew text-[18px] font-bold text-[#2b1d12] shadow">{room.lock.kind === "word" ? room.lock.letters[k] : "✓"}</span>}
              </button>
            )
          })}
        </div>
      </div>
    </PlayFrame>
  )
}

function LockPanel({ lock, last, onOpen }: { lock: Lock; last: boolean; onOpen: () => void }) {
  const [open, setOpen] = useState(false)
  const props = { done: open, onDone: () => setOpen(true) }
  return (
    <div className="mt-2">
      <h2 className="flex items-center gap-2 font-display text-[26px] leading-tight"><LockIcon className="h-6 w-6 shrink-0" aria-hidden="true" />{open ? "Замок открыт!" : lock.kind === "count" ? "Набери код: посчитай в комнате" : lock.kind === "truth" ? "Что здесь правда?" : "Собери слово из букв"}</h2>
      {lock.kind === "count" && <Count lock={lock} {...props} />}
      {lock.kind === "truth" && <Truth lock={lock} {...props} />}
      {lock.kind === "word" && <Spell lock={lock} {...props} />}
      {open && <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={onOpen}>{last ? "Открыть последнюю дверь" : "В следующую комнату"}</button>}
    </div>
  )
}

interface Panel<K> { lock: Extract<Lock, { kind: K }>; done: boolean; onDone: () => void }

function Count({ lock, done, onDone }: Panel<"count">) {
  const [code, setCode] = useState(() => lock.asks.map(() => 0))
  const [bad, setBad] = useState<number[]>([]), [clean, setClean] = useState(true)
  const gain = useGain(), round = "ds-press flex h-12 w-12 items-center justify-center rounded-full bg-[#0c4a75] text-white disabled:opacity-40"
  const turn = (i: number, by: number) => { setCode(code.map((v, k) => (k === i ? v + by : v))); setBad([]) }
  function check() {
    const off = lock.asks.flatMap((a, i) => (a.n === code[i] ? [] : [i]))
    chime(!off.length)
    if (off.length) { setBad(off); setClean(false) } else { gain(clean); gain(clean); onDone() }
  }
  return (
    <>
      <ul className="mt-3 space-y-3">
        {lock.asks.map((a, i) => (
          <li key={a.line.he} className={cn("rounded-2xl border-4 bg-[#f6e3c3] px-3 py-2", bad.includes(i) ? "kids-shake border-[#c2503c]" : done ? "border-[#1f8a4c]" : "border-transparent")}>
            <Phrase say={a.line} />
            <div className="mt-1 flex items-center justify-center gap-4">
              <button type="button" aria-label="Меньше" disabled={done || code[i] === 0} className={round} onClick={() => turn(i, -1)}><Minus className="h-5 w-5" aria-hidden="true" /></button>
              <span className="w-10 text-center text-[32px] font-semibold" aria-live="polite">{code[i]}</span>
              <button type="button" aria-label="Больше" disabled={done || code[i] === 10} className={round} onClick={() => turn(i, 1)}><Plus className="h-5 w-5" aria-hidden="true" /></button>
            </div>
          </li>
        ))}
      </ul>
      {!done && <button type="button" className={cn(sandBtn, "mt-4 w-full")} onClick={check}>Проверить код</button>}
    </>
  )
}

function Truth({ lock, onDone }: Panel<"truth">) {
  const [right, setRight] = useState<number[]>([]), [slip, setSlip] = useState<number | null>(null), [missed, setMissed] = useState<number[]>([])
  const gain = useGain()
  function say(i: number, v: boolean) {
    const ok = lock.lines[i].ok === v
    chime(ok)
    if (!ok) { setSlip(i); setMissed([...missed, i]); return }
    gain(!missed.includes(i)); setSlip(null)
    const next = [...right, i]
    setRight(next)
    if (next.length === lock.lines.length) onDone()
  }
  return (
    <ul className="mt-3 space-y-3">
      {lock.lines.map((l, i) => (
        <li key={l.he} className={cn("rounded-2xl border-4 bg-[#f6e3c3] px-3 py-2", choiceTone(right.includes(i) ? "right" : null), slip === i && "kids-shake !border-[#c2503c]")}>
          <Phrase say={l} translation={right.includes(i) ? "shown" : "ask"} />
          {right.includes(i) && <p className="text-[17px] font-semibold">{l.ok ? "Да, это правда" : "Верно, это неправда"}</p>}
          {!right.includes(i) && <div className="mt-1 grid grid-cols-2 gap-3">{[true, false].map((v) => <button key={String(v)} type="button" onClick={() => say(i, v)} className="ds-press min-h-12 rounded-full bg-[#0c4a75] text-[18px] font-semibold text-white">{v ? "Правда" : "Неправда"}</button>)}</div>}
        </li>
      ))}
    </ul>
  )
}

function Spell({ lock, done, onDone }: Panel<"word">) {
  const letters = lock.word.he.normalize("NFD").replace(/[^א-ת]/g, "").split("")
  const [put, setPut] = useState<number[]>([]), [bad, setBad] = useState<number | null>(null), [clean, setClean] = useState(true)
  const gain = useGain()
  function tap(i: number) {
    const ok = lock.letters[i] === letters[put.length]
    chime(ok)
    if (!ok) { setBad(i); setClean(false); return }
    const next = [...put, i]
    setPut(next); setBad(null)
    if (next.length === letters.length) { gain(clean); gain(clean); onDone() }
  }
  return (
    <div className="mt-4 text-center">
      <p className="text-[18px]">Подсказка: это слово значит «{lock.word.ru}». Читаем справа налево.</p>
      <ol className="mt-4 flex justify-center gap-3 [direction:rtl]">{letters.map((l, i) => <li key={i} className="flex h-20 w-16 items-center justify-center rounded-2xl border-4 border-dashed border-[#c98b43] bg-[#fffdf7] font-hebrew text-[46px] font-semibold">{i < put.length ? l : ""}</li>)}</ol>
      {done ? <div className="mt-4"><Phrase say={lock.word} big center auto translation="shown" /></div>
        : <div className="mt-5 flex justify-center gap-3">{lock.letters.map((l, i) => <button key={i} type="button" aria-label={`Буква ${l}`} disabled={put.includes(i)} onClick={() => tap(i)} className={cn("ds-press h-16 w-16 rounded-2xl bg-[#dcecf8] font-hebrew text-[38px] font-semibold disabled:opacity-30", bad === i && "kids-shake")}>{l}</button>)}</div>}
    </div>
  )
}
