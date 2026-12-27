"use client"

import { useContext, useState } from "react"
import { cn } from "@/lib/utils"
import { stableShuffle } from "@/lib/shuffle"
import { syllablesFor } from "@/lib/kids-syllables"
import { lettersOf, type LetterPlay, type PlayLetter } from "@/lib/kids-play"
import type { KidsWord } from "@/lib/kids"
import { Finish, Listen, Phrase, PlayContext, PlayFrame, sandBtn } from "./shared"

type Scene = React.ComponentProps<typeof PlayFrame>["scene"]
const READ = 6

export function Glyph({ children, className }: { children: string; className?: string }) {
  return <span dir="rtl" lang="he" className={cn("font-hebrew font-semibold leading-none", className)}>{children}</span>
}

/** What to look for: the name of the letter, never the letter itself */
export function LetterName({ l, auto = true }: { l: PlayLetter; auto?: boolean }) {
  return <div className="flex items-center gap-3"><Listen he={l.nameHe} auto={auto} /><strong className="font-display text-[40px] font-semibold leading-tight">{l.name}</strong></div>
}

/** Every letter twice, in a mixed order, never the same one in a row */
export function twice(letters: PlayLetter[]): PlayLetter[] {
  const mix = (a: string[]) => stableShuffle(a).map((x) => letters.find((l) => l.letter === x)!)
  const ids = letters.map((l) => l.letter), a = mix(ids), b = mix([...ids].reverse())
  if (b.length > 1 && b[0] === a[a.length - 1]) b.push(b.shift()!)
  return [...a, ...b]
}
/** Picture words in turn: one for each letter, then the second ones */
export function wordsInTurn(letters: PlayLetter[], most: number): Array<{ l: PlayLetter; w: KidsWord }> {
  const rows = Math.max(...letters.map((l) => l.words.length))
  return Array.from({ length: rows }, (_, i) => stableShuffle(letters.filter((l) => l.words[i]).map((l) => l.letter + i)).map((k) => letters.find((l) => l.letter === k[0])!).map((l) => ({ l, w: l.words[i] }))).flat().slice(0, most)
}

/** The letters of the lesson on one screen: hear the name, see the picture word */
export function Meet({ play, scene, button, onNext }: { play: LetterPlay; scene: Scene; button: string; onNext: () => void }) {
  return (
    <PlayFrame scene={scene} title={play.title} progress={0}>
      <div className="flex flex-1 items-center justify-center">
        <div className="lx-play-paper kids-pop w-full max-w-4xl rounded-[32px] p-4 text-center sm:p-8">
          <h2 className="font-display text-[30px] leading-tight">Познакомься с буквами</h2>
          <p className="mt-1 text-[18px]">Веди по букве пальцем и повторяй её имя.</p>
          <ul className={cn("[direction:rtl] mt-4 grid grid-cols-2 gap-3", play.letters.length > 2 ? "lg:grid-cols-4" : "mx-auto max-w-xl")}>
            {lettersOf(play).map((l) => (
              <li key={l.letter} className="[direction:ltr] flex flex-col items-center rounded-3xl bg-[#dcecf8] px-2 py-3">
                <Glyph className="text-[84px] sm:text-[110px]">{l.letter}</Glyph>
                <div className="mt-2 flex items-center gap-2"><Listen he={l.nameHe} /><strong className="text-[22px] font-semibold">{l.name}</strong></div>
                <p className="text-[15px]">{l.sound}</p>
                <div className="mt-2 w-full border-t border-[#a9c8de] pt-2"><span className="text-[36px] leading-none" aria-hidden="true">{l.words[0].emoji}</span><Phrase say={l.words[0]} center translation="none" /></div>
              </li>
            ))}
          </ul>
          <button type="button" className={cn(sandBtn, "mt-5")} onClick={onNext}>{button}</button>
        </div>
      </div>
    </PlayFrame>
  )
}

/** The end of a letter game; a child who learns to read first reads a few syllables with the same letters */
export function LetterEnd({ play, scene, title, text, onAgain }: { play: LetterPlay; scene: Scene; title: string; text: string; onAgain: () => void }) {
  const { older } = useContext(PlayContext)
  const [syllables] = useState(() => (older ? stableShuffle(lettersOf(play).flatMap((l) => syllablesFor(l.letter))).slice(0, READ) : []))
  const [at, setAt] = useState(0)
  const [open, setOpen] = useState(false)
  const s = syllables[at]
  if (s) return (
    <PlayFrame scene={scene} title={play.title} progress={0.95}>
      <div className="flex flex-1 items-center justify-center">
        <div key={at} className="lx-play-paper kids-pop w-full max-w-md rounded-[32px] p-7 text-center">
          <p className="text-[18px] font-semibold">Прочитай слог вслух: {at + 1} из {syllables.length}</p>
          <p className="my-6"><Glyph className="text-[110px]">{s.he}</Glyph></p>
          {open && <p className="mb-4 text-[30px] font-semibold" role="status">{s.ru}</p>}
          <button type="button" className={cn(sandBtn, "w-full")} onClick={() => { if (open) { setAt(at + 1); setOpen(false) } else setOpen(true) }}>{open ? "Дальше" : "Прочитали! Проверить"}</button>
        </div>
      </div>
    </PlayFrame>
  )
  return (
    <PlayFrame scene={scene} title={play.title} progress={1}>
      <Finish title={title} text={text} onAgain={onAgain}>
        <p dir="rtl" lang="he" className={cn("font-hebrew mt-4 text-balance font-semibold leading-snug", play.letters.length > 8 ? "text-[32px]" : "text-[56px]")}>{play.letters.join(" ")}</p>
      </Finish>
    </PlayFrame>
  )
}
