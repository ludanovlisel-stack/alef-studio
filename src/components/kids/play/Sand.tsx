"use client"

import { useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { lettersOf, type LetterPlay, type PlayLetter } from "@/lib/kids-play"
import type { KidsWord } from "@/lib/kids"
import { chime } from "../sound"
import { Glyph, LetterEnd, LetterName, Meet, wordsInTurn } from "./letters"
import { Cover, Listen, paperBtn, Phrase, PlayFrame, sandBtn } from "./shared"

const SIZE = 480, INK = 44, GRID = 12
/** How much of the letter has to be under the finger's track */
const ENOUGH = 0.6

type Step = { l: PlayLetter } & ({ kind: "trace" | "memory" } | { kind: "shells"; w: KidsWord })

/** Letters with their marks, as they stand in the word */
const pieces = (he: string) => he.match(/[א-ת][֑-ׇ]*/g) ?? []

/** Wet sand and a finger: over the outline, then from memory after a wave, then the letter is looked for in words */
export function Sand({ play }: { play: LetterPlay }) {
  const [list] = useState<Step[]>(() => {
    const letters = lettersOf(play)
    return [...letters.flatMap((l) => [{ l, kind: "trace" as const }, { l, kind: "memory" as const }]), ...wordsInTurn(letters, 8).map(({ l, w }) => ({ l, w, kind: "shells" as const }))]
  })
  const [at, setAt] = useState(-2)
  const step = list[at]
  function go(n: number) { setAt(n); window.scrollTo({ top: 0 }) }

  if (at === -2) return (
    <PlayFrame scene="beach" title={play.title} progress={null}>
      <Cover kind="Рисование" title={play.title} text={play.intro} art={<span className="text-[120px] leading-none" aria-hidden="true">🏖️</span>}>
        <button type="button" className={sandBtn} onClick={() => go(-1)}>На пляж</button>
      </Cover>
    </PlayFrame>
  )
  if (at === -1) return <Meet play={play} scene="beach" button="Рисовать на песке" onNext={() => go(0)} />
  if (!step) return <LetterEnd play={play} scene="beach" title="Весь пляж в буквах!" text="Волна смоет рисунок, а буквы останутся у тебя в памяти." onAgain={() => go(-2)} />
  return (
    <PlayFrame scene="beach" title={play.title} progress={at / list.length}>
      {step.kind === "shells" ? <Shells key={at} l={step.l} w={step.w} onNext={() => go(at + 1)} /> : <Draw key={at} l={step.l} memory={step.kind === "memory"} onNext={() => go(at + 1)} />}
    </PlayFrame>
  )
}

function Draw({ l, memory, onNext }: { l: PlayLetter; memory: boolean; onNext: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const outline = useRef<HTMLSpanElement>(null)
  const drawing = useRef(false)
  const [drawn, setDrawn] = useState(false)
  const [tries, setTries] = useState(0)
  const [done, setDone] = useState(false)
  const [wave, setWave] = useState(memory ? 1 : 0)

  function point(e: React.PointerEvent<HTMLCanvasElement>): [number, number] {
    const r = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * SIZE, ((e.clientY - r.top) / r.height) * SIZE]
  }
  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    const ctx = e.currentTarget.getContext("2d")
    if (!ctx || done) return
    e.currentTarget.setPointerCapture(e.pointerId)
    Object.assign(ctx, { lineWidth: INK, lineCap: "round", lineJoin: "round", strokeStyle: "#8f6228" })
    const [x, y] = point(e)
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.1, y); ctx.stroke()
    drawing.current = true
    setDrawn(true)
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    const ctx = drawing.current && e.currentTarget.getContext("2d")
    if (ctx) { ctx.lineTo(...point(e)); ctx.stroke() }
  }
  function wash() {
    canvas.current?.getContext("2d")?.clearRect(0, 0, SIZE, SIZE)
    setDrawn(false); setWave(wave + 1)
  }
  /** The outline is the same letter in the same font; the share of its points that the finger has passed */
  function covered(): number {
    const ink = canvas.current?.getContext("2d")?.getImageData(0, 0, SIZE, SIZE).data, el = outline.current
    const c = document.createElement("canvas"); c.width = c.height = SIZE
    const ctx = c.getContext("2d")
    if (!ink || !el || !ctx) return 1
    const box = el.parentElement!.getBoundingClientRect(), css = getComputedStyle(el)
    ctx.font = `${css.fontWeight} ${(parseFloat(css.fontSize) / box.width) * SIZE}px ${css.fontFamily}`
    ctx.textAlign = "center"
    const m = ctx.measureText(l.letter), r = el.getBoundingClientRect()
    const middle = ((r.top + r.height / 2 - box.top) / box.height) * SIZE
    ctx.fillText(l.letter, SIZE / 2, middle + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2)
    const shape = ctx.getImageData(0, 0, SIZE, SIZE).data
    let all = 0, hit = 0
    for (let y = 0; y < SIZE; y += GRID) for (let x = 0; x < SIZE; x += GRID) {
      const i = (y * SIZE + x) * 4 + 3
      if (shape[i] > 128) { all++; if (ink[i] > 60) hit++ }
    }
    return all ? hit / all : 1
  }
  /** From memory the letter may be smaller or stand aside, so the child compares; over the outline a second try is always enough */
  function check() {
    if (!memory && covered() < ENOUGH && tries < 1) { chime(false); setTries(tries + 1); return }
    chime(true); setDone(true)
  }

  return (
    <div className="grid flex-1 content-start items-center gap-4 lg:grid-cols-[2fr_3fr] lg:content-center">
      <section className="lx-play-paper kids-pop rounded-[28px] p-4 sm:p-6">
        <p className="text-[18px] font-semibold">{done ? (memory ? "Сравни со светлой буквой. Похоже? Назови её!" : "Красиво! Назови букву вслух:") : memory ? "Волна смыла букву! Нарисуй её по памяти:" : "Проведи пальцем по всей букве:"}</p>
        <LetterName l={l} />
        {tries > 0 && !done && <p className="text-[18px]" role="status">Почти! Пройди пальцем там, где песок ещё ровный.</p>}
        <div className="mt-3 flex flex-wrap gap-3">
          {done
            ? <button type="button" className={cn(sandBtn, "w-full")} onClick={onNext}>Дальше</button>
            : <><button type="button" className={cn(paperBtn, "min-h-14 border-2 border-[#d9b98a]")} onClick={wash}>Смыть волной</button>
                <button type="button" className={cn(sandBtn, "flex-1 disabled:opacity-50")} disabled={!drawn} onClick={check}>Готово</button></>}
        </div>
      </section>
      <div className="lx-play-sand relative select-none mx-auto aspect-square w-full max-w-[min(520px,calc(100dvh-140px))] overflow-hidden rounded-[32px]">
        <span ref={outline} dir="rtl" lang="he" aria-hidden="true" className={cn("font-hebrew pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 text-[250px] font-semibold leading-none sm:text-[380px]", done ? "text-[#fffaf0]/85" : memory ? "opacity-0" : "text-[#fffaf0]/80 mix-blend-soft-light [-webkit-text-stroke:3px_#fffaf0]")}>{l.letter}</span>
        <canvas ref={canvas} width={SIZE} height={SIZE} onPointerDown={start} onPointerMove={move} onPointerUp={() => { drawing.current = false }} onPointerCancel={() => { drawing.current = false }}
          className="absolute inset-0 h-full w-full touch-none" role="img" aria-label={`Песок, чтобы нарисовать букву ${l.name}`} />
        {wave > 0 && <span key={wave} className="lx-play-wave pointer-events-none absolute inset-0 z-20" aria-hidden="true" />}
      </div>
    </div>
  )
}

/** The letters of a word are shells: all the called ones are gathered */
function Shells({ l, w, onNext }: { l: PlayLetter; w: KidsWord; onNext: () => void }) {
  const parts = pieces(w.he), need = parts.filter((p) => p[0] === l.letter).length
  const [got, setGot] = useState<number[]>([])
  const [wrong, setWrong] = useState<number | null>(null)
  const done = got.length === need
  function press(i: number) {
    if (done || got.includes(i)) return
    const ok = parts[i][0] === l.letter
    chime(ok); setWrong(ok ? null : i)
    if (ok) setGot([...got, i])
  }
  return (
    <div className="flex flex-1 items-center justify-center">
      <section className="lx-play-paper kids-pop w-full max-w-3xl rounded-[32px] p-5 text-center sm:p-8">
        <p className="text-[19px] font-semibold">{done ? "Собрали! Скажи слово вслух:" : need > 1 ? `Собери ракушки с этой буквой. Их здесь ${need}!` : "Найди в слове ракушку с этой буквой:"}</p>
        {done ? <div className="mt-2"><Phrase say={w} big center auto translation="shown" /></div> : <div className="flex items-center justify-center gap-3"><Listen he={l.nameHe} /><strong className="font-display text-[34px] font-semibold">{l.name}</strong></div>}
        <span className="mt-2 block text-[64px] leading-none" aria-hidden="true">{w.emoji}</span>
        <div dir="rtl" className="mt-5 flex flex-wrap justify-center gap-2 sm:gap-4" role="group" aria-label="Слово из ракушек">
          {parts.map((p, i) => (
            <button key={i} type="button" aria-label={`Ракушка ${p[0]}`} onClick={() => press(i)}
              className={cn("ds-press flex h-24 w-[62px] items-center justify-center rounded-[50%_50%_28%_28%] border-4 sm:h-32 sm:w-24", got.includes(i) ? "border-[#1f8a4c] bg-[#d9f5e2]" : "border-[#d99f7a] bg-[#ffe6d6]", wrong === i && "kids-shake opacity-60")}><Glyph className="text-[42px] leading-[1.4] sm:text-[60px]">{p}</Glyph></button>
          ))}
        </div>
        {done && <button type="button" className={cn(sandBtn, "mt-6 w-full")} onClick={onNext}>Дальше</button>}
      </section>
    </div>
  )
}
