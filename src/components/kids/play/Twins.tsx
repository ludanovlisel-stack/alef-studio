"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { stableShuffle } from "@/lib/shuffle"
import { lettersOf, type LetterPlay, type PlayLetter } from "@/lib/kids-play"
import type { KidsWord } from "@/lib/kids"
import { chime } from "../sound"
import { Glyph, LetterEnd, LetterName, Meet } from "./letters"
import { choiceTone, Cover, Phrase, PlayFrame, sandBtn } from "./shared"

/** Letters that are easy to mix up, and what tells one from the other */
const ALIKE: Array<{ pair: [string, string]; tell: [string, string] }> = [
  { pair: ["ה", "ח"], tell: ["У хэй слева есть щёлка: ножка не достаёт до крыши.", "У хет щёлки нет: обе ножки держат крышу."] },
  { pair: ["ו", "ז"], tell: ["У вав шляпка смотрит только в одну сторону.", "У заин шляпка торчит в обе стороны."] },
  { pair: ["ד", "ר"], tell: ["У далет сзади острый уголок.", "У рейш спинка круглая."] },
  { pair: ["ב", "כ"], tell: ["У бет внизу есть хвостик.", "У каф спинка гладкая, без хвостика."] },
]
const FIELD = 12, HIDDEN = 5

type Step = { pair: [PlayLetter, PlayLetter]; tell: [string, string]; target: PlayLetter; other: PlayLetter } & ({ kind: "which"; swap: boolean } | { kind: "search" } | { kind: "word"; w: KidsWord })

function steps(letters: PlayLetter[]): Step[] {
  const by = (ch: string) => letters.find((l) => l.letter === ch)
  return ALIKE.flatMap(({ pair, tell }) => {
    const a = by(pair[0]), b = by(pair[1])
    if (!a || !b) return []
    const base = { pair: [a, b] as [PlayLetter, PlayLetter], tell }
    const words = [...a.words.slice(0, 2).map((w) => ({ t: a, o: b, w })), ...b.words.slice(0, 2).map((w) => ({ t: b, o: a, w }))]
    return [
      { ...base, kind: "which", target: a, other: b, swap: false }, { ...base, kind: "which", target: b, other: a, swap: true },
      { ...base, kind: "search", target: a, other: b }, { ...base, kind: "search", target: b, other: a },
      ...stableShuffle(words).map(({ t, o, w }) => ({ ...base, kind: "word" as const, target: t, other: o, w })),
    ] satisfies Step[]
  })
}

/** Letters that look alike: what is different, find them all with a magnifier, then in words */
export function Twins({ play }: { play: LetterPlay }) {
  const [letters] = useState(() => lettersOf(play))
  const [list] = useState(() => steps(letters))
  const [at, setAt] = useState(-2)
  const step = list[at]
  function go(n: number) { setAt(n); window.scrollTo({ top: 0 }) }

  if (at === -2) return (
    <PlayFrame scene="case" title={play.title} progress={null}>
      <Cover kind="Найди отличие" title={play.title} text={play.intro} art={<span className="text-[120px] leading-none" aria-hidden="true">🔍</span>}>
        <button type="button" className={sandBtn} onClick={() => go(-1)}>Взять лупу</button>
      </Cover>
    </PlayFrame>
  )
  if (at === -1) return <Meet play={play} scene="case" button="Искать отличия" onNext={() => go(0)} />
  if (!step) return <LetterEnd play={play} scene="case" title="Близнецов больше не путаем" text="Каждая буква найдена. Теперь их легко узнать даже без лупы!" onAgain={() => go(-2)} />
  return (
    <PlayFrame scene="case" title={play.title} progress={at / list.length}>
      {step.kind === "search" ? <Search key={at} step={step} seed={at} onNext={() => go(at + 1)} /> : <Which key={at} step={step} onNext={() => go(at + 1)} />}
    </PlayFrame>
  )
}

function Which({ step, onNext }: { step: Step & ({ kind: "which"; swap: boolean } | { kind: "word"; w: KidsWord }); onNext: () => void }) {
  const [met, setMet] = useState(false)
  const [wrong, setWrong] = useState(false)
  const word = step.kind === "word" ? step.w : null
  const show = step.kind === "which" && step.swap ? [step.pair[1], step.pair[0]] : step.pair
  function choose(l: PlayLetter) { if (met) return; const ok = l === step.target; chime(ok); setMet(ok); setWrong(!ok) }
  return (
    <div className="flex flex-1 items-center justify-center">
      <section className="lx-play-paper kids-pop w-full max-w-2xl rounded-[32px] p-5 text-center sm:p-8">
        {word
          ? <><p className="text-[19px] font-semibold">Посмотри на первую букву справа. Какая она?</p>
              <span className="mt-2 block text-[64px] leading-none" aria-hidden="true">{word.emoji}</span><div className="mt-2"><Phrase say={word} big center auto translation="none" /></div></>
          : <><p className="text-[19px] font-semibold">Где здесь эта буква?</p><div className="flex justify-center"><LetterName l={step.target} /></div><p className="mt-1 text-[18px]">{step.tell[step.pair.indexOf(step.target)]}</p></>}
        <div className="mt-4 grid grid-cols-2 gap-4">
          {show.map((l) => (
            <button key={l.letter} type="button" onClick={() => choose(l)} aria-label={`Буква ${l.letter}`}
              className={cn("ds-press flex flex-col items-center justify-center rounded-[28px] border-4 bg-[#dcecf8] py-5", choiceTone(met && l === step.target ? "right" : wrong && l !== step.target ? "wrong" : null))}>
              <Glyph className={word ? "text-[110px]" : "text-[150px] sm:text-[190px]"}>{l.letter}</Glyph>
              {(met || word) && <span className="mt-2 text-[20px] font-semibold">{l.name}</span>}
            </button>
          ))}
        </div>
        {wrong && !met && <p className="mt-4 text-[18px]" role="status">Это {step.other.name}. {step.tell[step.pair.indexOf(step.other)]}</p>}
        {met && <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={onNext}>Дальше</button>}
      </section>
    </div>
  )
}

/** Small blurred letters: the magnifier makes one of them big and clear, then it can be taken */
function Search({ step, seed, onNext }: { step: Step; seed: number; onNext: () => void }) {
  const [tiles] = useState(() => stableShuffle(Array.from({ length: FIELD }, (_, i) => ({ id: i, l: i < HIDDEN ? step.target.letter : step.other.letter, seed }))))
  const [look, setLook] = useState<number | null>(null)
  const [found, setFound] = useState<number[]>([])
  const [slip, setSlip] = useState(false)
  const left = HIDDEN - found.length
  function press(id: number, l: string) {
    if (look !== id) { setLook(id); setSlip(false); return }
    if (found.includes(id)) return
    const ok = l === step.target.letter
    chime(ok); setSlip(!ok)
    if (ok) setFound([...found, id])
  }
  return (
    <div className="grid flex-1 content-start items-center gap-4 lg:grid-cols-[2fr_3fr] lg:content-center">
      <section className="lx-play-paper kids-pop rounded-[28px] p-4 sm:p-6">
        <p className="text-[18px] font-semibold">{left ? "Наведи лупу и найди все буквы:" : "Все нашлись! Назови их вслух:"}</p>
        <div className="flex items-center gap-4"><LetterName l={step.target} /><Glyph className="text-[60px]">{step.target.letter}</Glyph></div>
        <p className="mt-1 text-[17px]">{step.tell[step.pair.indexOf(step.target)]}</p>
        <p className="mt-2 text-[18px] font-semibold" role="status">{slip ? `Нет, это ${step.other.name}. Смотри внимательно!` : left ? `Осталось найти: ${left}` : "Отличная работа!"}</p>
        {!left && <button type="button" className={cn(sandBtn, "mt-4 w-full")} onClick={onNext}>Дальше</button>}
      </section>
      <div className="grid grid-cols-4 gap-2 rounded-[28px] bg-[#f3e2c0] p-3 sm:gap-4 sm:p-6" role="group" aria-label="Буквы под лупой">
        {tiles.map((t) => {
          const near = look === t.id, got = found.includes(t.id)
          return (
            <button key={t.id} type="button" disabled={!left} aria-label={near || got ? `Буква ${t.l}` : "Неясная буква"} onClick={() => press(t.id, t.l)}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") { setLook(t.id); setSlip(false) } }} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setLook(t.id) }}
              className={cn("relative flex aspect-square items-center justify-center rounded-full border-4 text-[#2b1d12] transition-transform motion-reduce:transition-none", got ? "border-[#1f8a4c] bg-[#d9f5e2]" : near ? "z-10 scale-110 border-[#8a4b12] bg-[#fff] shadow-xl" : "border-transparent bg-[#fff8ea]")}>
              <Glyph className={cn(near || got ? "text-[52px] sm:text-[80px]" : "text-[26px] opacity-70 blur-[3px] sm:text-[34px]")}>{t.l}</Glyph>
            </button>
          )
        })}
      </div>
    </div>
  )
}
