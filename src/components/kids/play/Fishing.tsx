"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { stableShuffle } from "@/lib/shuffle"
import { lettersOf, type LetterPlay } from "@/lib/kids-play"
import { chime } from "../sound"
import { Glyph, LetterEnd, LetterName, Meet, twice, wordsInTurn } from "./letters"
import { Cover, Phrase, PlayFrame, sandBtn } from "./shared"

const SKINS = ["#ffb45c", "#ff8f7a", "#ffd95a", "#9be0a8", "#f7a8d0", "#b7c8ff", "#ffc48a", "#8fe0dc"]
const FISH = 8

function Fish({ letter, skin }: { letter: string; skin: string }) {
  return (
    <span className="relative flex h-[84px] w-full max-w-[150px] items-center justify-center sm:h-[104px]">
      <svg viewBox="0 0 150 104" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <path d="M112 52 146 22v60z" fill={skin} stroke="#173a52" strokeWidth="4" strokeLinejoin="round" />
        <path d="M54 16c14-18 36-14 42 2z" fill={skin} stroke="#173a52" strokeWidth="4" strokeLinejoin="round" />
        <ellipse cx="64" cy="53" rx="56" ry="38" fill={skin} stroke="#173a52" strokeWidth="4" />
        <circle cx="26" cy="44" r="6" fill="#173a52" /><path d="M12 64q8 7 16 2" fill="none" stroke="#173a52" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <Glyph className="relative -translate-x-1 text-[46px] text-[#1c130b] sm:text-[58px]">{letter}</Glyph>
    </span>
  )
}

/** The sea is full of fish with letters: the called one goes on the hook, first by its name, then by a picture word */
export function Fishing({ play }: { play: LetterPlay }) {
  const [letters] = useState(() => lettersOf(play))
  const [asks] = useState(() => [...twice(letters).map((l) => ({ l, w: null })), ...wordsInTurn(letters, 6)])
  const [at, setAt] = useState(-2)
  const [caught, setCaught] = useState<number | null>(null)
  const [wrong, setWrong] = useState<number | null>(null)
  const ask = asks[at]
  const shoal = stableShuffle(Array.from({ length: FISH }, (_, i) => ({ id: i, letter: letters[i % letters.length].letter, at })))

  function go(n: number) { setAt(n); setCaught(null); setWrong(null); window.scrollTo({ top: 0 }) }
  function pull(id: number, letter: string) {
    if (caught !== null) return
    if (letter === ask.l.letter) { chime(true); setCaught(id); setWrong(null) } else { chime(false); setWrong(id) }
  }

  if (at === -2) return (
    <PlayFrame scene="sea" title={play.title} progress={null}>
      <Cover kind="Рыбалка за буквами" title={play.title} text={play.intro} art={<span className="text-[120px] leading-none" aria-hidden="true">🎣</span>}>
        <button type="button" className={sandBtn} onClick={() => go(-1)}>На рыбалку</button>
      </Cover>
    </PlayFrame>
  )
  if (at === -1) return <Meet play={play} scene="sea" button="Закинуть удочку" onNext={() => go(0)} />
  if (!ask) return <LetterEnd play={play} scene="sea" title="Вот это улов!" text={`Рыб в ведре: ${asks.length}. Назови буквы, которые ты знаешь, и отпусти рыбок в море.`} onAgain={() => go(-2)} />

  const slip = wrong === null ? null : letters.find((l) => l.letter === shoal.find((f) => f.id === wrong)?.letter)
  return (
    <PlayFrame scene="sea" title={play.title} progress={at / asks.length}>
      <div className="grid flex-1 content-start items-center gap-4 lg:grid-cols-[2fr_3fr] lg:content-center">
        <section key={at} className="lx-play-paper kids-pop rounded-[28px] p-4 sm:p-6">
          <p className="text-[18px] font-semibold">{caught !== null ? "Поймали! Назови букву и слово:" : ask.w ? "Поймай букву, с которой начинается слово:" : "Поймай рыбку с буквой:"}</p>
          {caught === null
            ? <div className="mt-2">{ask.w ? <div className="flex items-center gap-4"><span className="text-[64px] leading-none" aria-hidden="true">{ask.w.emoji}</span><Phrase say={ask.w} auto translation="none" /></div> : <LetterName l={ask.l} />}</div>
            : <div className="mt-2 flex items-center gap-5"><div className="text-center"><Glyph className="text-[72px]">{ask.l.letter}</Glyph><p className="text-[18px] font-semibold">{ask.l.name}</p></div><span className="text-[52px] leading-none" aria-hidden="true">{(ask.w ?? ask.l.words[0]).emoji}</span><Phrase say={ask.w ?? ask.l.words[0]} auto={!ask.w} translation="shown" /></div>}
          {slip && <p className="mt-3 text-[18px]" role="status">Это {slip.name}. Отпускаем и ищем дальше!</p>}
          {caught !== null && <button type="button" className={cn(sandBtn, "mt-4 w-full")} onClick={() => go(at + 1)}>{at + 1 === asks.length ? "Посмотреть улов" : "Ловить дальше"}</button>}
          <p className="mt-3 text-[16px] font-semibold"><span aria-hidden="true">🪣</span> В ведре: {at + (caught !== null ? 1 : 0)}</p>
        </section>
        <div className="grid grid-cols-2 gap-x-2 gap-y-1 overflow-hidden rounded-[28px] bg-[#0a4f78]/35 p-3 sm:grid-cols-4 sm:gap-y-8 sm:py-10" role="group" aria-label="Море с рыбками">
          {shoal.map((f, i) => (
            <button key={`${at}-${f.id}`} type="button" disabled={caught !== null} aria-label={`Рыбка с буквой ${f.letter}`} onClick={() => pull(f.id, f.letter)}
              className={cn("flex items-center justify-center rounded-3xl", caught === f.id && "lx-play-caught", wrong === f.id && "kids-shake")}>
              <span className="lx-play-swim block w-full max-w-[150px]" style={{ animationDelay: `${-i * 0.7}s` }}><Fish letter={f.letter} skin={SKINS[f.id]} /></span>
            </button>
          ))}
        </div>
      </div>
    </PlayFrame>
  )
}
