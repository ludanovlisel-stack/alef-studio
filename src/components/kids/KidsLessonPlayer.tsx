"use client"

import { createContext, useContext, useEffect, useState, useSyncExternalStore, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"
import { starsFor, type KidsBreak, type KidsGame, type KidsStep, type KidsWord } from "@/lib/kids"
import { splitFirstLetter, type KidsLetter, type KidsLetterStep } from "@/lib/kids-letters"
import type { KidsSyllable } from "@/lib/kids-syllables"
import { saveKidsProgress } from "@/server/actions/kids"
import { chime } from "./sound"

interface Props {
  lesson: { id: string; title: string; emoji: string }
  game: KidsGame
  /** Teacher preview: nothing is saved */
  preview?: boolean
  backHref?: string
  /** 8–10 year olds: the Russian-letter reading is hidden behind a hint button */
  older?: boolean
}

/** Whether the child is 8–10: they read Hebrew, so the reading in Russian letters is only a hint */
const OlderContext = createContext(false)

const TILE_COLORS = ["bg-sky-100", "bg-amber-100", "bg-emerald-100", "bg-rose-100", "bg-orange-100", "bg-lime-100"]

/* ---------- Resume a long lesson from the part where the child stopped ---------- */

interface Resume { part: number; mistakes: number }
const resumeKey = (id: string) => `kids-resume:${id}`
const noSubscribe = () => () => {}
function readResume(id: string): string | null {
  try { return localStorage.getItem(resumeKey(id)) } catch { return null }
}
function writeResume(id: string, value: Resume | null) {
  try {
    if (value) localStorage.setItem(resumeKey(id), JSON.stringify(value))
    else localStorage.removeItem(resumeKey(id))
  } catch { /* private mode: the lesson simply starts from the beginning */ }
}
function parseResume(raw: string | null, parts: number): Resume | null {
  try {
    const r = raw ? (JSON.parse(raw) as Resume) : null
    return r && r.part > 0 && r.part < parts ? r : null
  } catch { return null }
}

export function KidsLessonPlayer({ lesson, game, preview = false, backHref = "/student/kids", older = false }: Props) {
  const router = useRouter()
  const { parts, breaks } = game
  const [phase, setPhase] = useState<"start" | "play" | "break" | "done">("start")
  const [part, setPart] = useState(0)
  const [idx, setIdx] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [, startSave] = useTransition()
  const savedRaw = useSyncExternalStore(noSubscribe, () => (preview ? null : readResume(lesson.id)), () => null)
  const saved = parseResume(savedRaw, parts.length)

  const total = parts.reduce((n, p) => n + p.length, 0)
  const done = parts.slice(0, part).reduce((n, p) => n + p.length, 0) + idx
  const step = parts[part]?.[idx]

  function begin(fromPart: number, prevMistakes: number) {
    setPart(fromPart)
    setIdx(0)
    setMistakes(prevMistakes)
    setPhase("play")
    chime(true)
  }

  function next() {
    if (idx < parts[part].length - 1) {
      setIdx(idx + 1)
      return
    }
    if (part < parts.length - 1) {
      if (!preview) writeResume(lesson.id, { part: part + 1, mistakes })
      setPhase("break")
      chime(true)
      return
    }
    setPhase("done")
    if (!preview) writeResume(lesson.id, null)
    chime(true)
    if (!preview) startSave(async () => { await saveKidsProgress(lesson.id, starsFor(mistakes, total)) })
  }

  const miss = () => { setMistakes((m) => m + 1); chime(false) }

  if (phase === "start") {
    return (
      <div className="flex min-h-[calc(100dvh-7rem)] flex-col items-center justify-center px-5 py-10 text-center">
        <span className="kids-bounce text-[110px] leading-none" aria-hidden="true">{lesson.emoji}</span>
        <h1 className="mt-6 text-[34px] font-semibold tracking-[-0.03em] text-ink">{lesson.title}</h1>
        <p className="mt-1 text-[16px] text-ink-2">{parts.length} {parts.length === 1 ? "часть" : "части"} с разминками · около 45–60 минут</p>
        {saved ? (
          <div className="mt-8 flex flex-col items-center gap-3">
            <button type="button" onClick={() => begin(saved.part, saved.mistakes)}
              className="ds-press inline-flex h-16 items-center gap-3 rounded-full bg-emerald-500 px-10 text-[22px] font-semibold text-white shadow-lg hover:bg-emerald-600">
              Продолжить: часть {saved.part + 1} ▶
            </button>
            <button type="button" onClick={() => { writeResume(lesson.id, null); begin(0, 0) }} className="text-[16px] font-medium text-ink-2 underline underline-offset-2">
              Начать сначала
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => begin(0, 0)}
            className="ds-press mt-8 inline-flex h-16 items-center gap-3 rounded-full bg-emerald-500 px-10 text-[22px] font-semibold text-white shadow-lg hover:bg-emerald-600">
            Играть ▶
          </button>
        )}
        <Link href={backHref} className="mt-6 text-sm font-medium text-ink-2 underline underline-offset-2">Назад</Link>
      </div>
    )
  }

  if (phase === "break") {
    return (
      <BreakScreen
        brk={breaks[part] ?? { kind: "count", upTo: 5 }}
        partDone={part + 1}
        partsTotal={parts.length}
        onContinue={() => { setPart(part + 1); setIdx(0); setPhase("play") }}
      />
    )
  }

  if (phase === "done" || !step) {
    const stars = starsFor(mistakes, total)
    return (
      <div className="relative flex min-h-[calc(100dvh-7rem)] flex-col items-center justify-center overflow-hidden px-5 py-10 text-center">
        <Confetti />
        <p className="text-[30px] font-semibold text-ink">Молодец! 🎉</p>
        <p className="mt-1 text-[17px] text-ink-2">Весь урок пройден!</p>
        <div className="mt-5 flex gap-3" aria-label={`${stars} из 3 звёзд`}>
          {[1, 2, 3].map((n) => (
            <span key={n} className={cn("kids-pop text-[72px] leading-none", n > stars && "opacity-20 grayscale")} style={{ animationDelay: `${n * 0.2}s` }}>⭐</span>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => router.refresh()}
            className="ds-press inline-flex h-14 items-center rounded-full bg-sky-500 px-8 text-[18px] font-semibold text-white hover:bg-sky-600">
            🔁 Ещё раз
          </button>
          <Link href={backHref} className="ds-press inline-flex h-14 items-center rounded-full bg-amber-400 px-8 text-[18px] font-semibold text-ink hover:bg-amber-500">
            🗺️ К урокам
          </Link>
        </div>
      </div>
    )
  }

  return (
    <OlderContext.Provider value={older}>
    <div className="mx-auto flex min-h-[calc(100dvh-7rem)] max-w-3xl flex-col px-4 py-4 sm:px-6">
      <div className="flex items-center gap-3">
        <Link href={backHref} aria-label="Выйти из урока" className="ds-press flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink shadow-sm">
          <X className="h-5 w-5" />
        </Link>
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-white shadow-inner">
          <div className="h-full rounded-full bg-emerald-400 transition-[width] duration-500" style={{ width: `${((done + 1) / total) * 100}%` }} />
        </div>
        <span className="shrink-0 rounded-full bg-white px-3 py-1 text-sm font-semibold text-ink shadow-sm">Часть {part + 1} из {parts.length}</span>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center py-6">
        {step.kind === "meet" && <Meet key={`${part}-${idx}`} step={step} onNext={next} />}
        {step.kind === "pick-picture" && <PickPicture key={`${part}-${idx}`} word={step.word} options={step.options} onRight={next} onWrong={miss} />}
        {step.kind === "pick-word" && <PickWord key={`${part}-${idx}`} word={step.word} options={step.options} onRight={next} onWrong={miss} />}
        {step.kind === "pairs" && <Pairs key={`${part}-${idx}`} words={step.words} onDone={next} onWrong={miss} />}
        {step.kind === "balloons" && <Balloons key={`${part}-${idx}`} word={step.word} options={step.options} onRight={next} onWrong={miss} />}
        {step.kind === "true-false" && <TrueFalse key={`${part}-${idx}`} word={step.word} shown={step.shown} onRight={next} onWrong={miss} />}

        {step.kind === "say" && <SayIt key={`${part}-${idx}`} word={step.word} onNext={next} />}
        {step.kind === "meet-letter" && <MeetLetter key={`${part}-${idx}`} step={step} onNext={next} />}
        {step.kind === "trace" && <Trace key={`${part}-${idx}`} letter={step.letter} onNext={next} />}
        {step.kind === "find-letter" && <FindLetter key={`${part}-${idx}`} letter={step.letter} options={step.options} onRight={next} onWrong={miss} />}
        {step.kind === "name-letter" && <NameLetter key={`${part}-${idx}`} letter={step.letter} options={step.options} onRight={next} onWrong={miss} />}
        {step.kind === "first-letter" && <FirstLetter key={`${part}-${idx}`} letter={step.letter} options={step.options} onRight={next} onWrong={miss} />}
        {step.kind === "letter-true-false" && <LetterTrueFalse key={`${part}-${idx}`} letter={step.letter} shown={step.shown} onRight={next} onWrong={miss} />}
        {step.kind === "letter-pairs" && <LetterPairs key={`${part}-${idx}`} letters={step.letters} onDone={next} onWrong={miss} />}
        {step.kind === "letter-balloons" && <LetterBalloons key={`${part}-${idx}`} letter={step.letter} options={step.options} onRight={next} onWrong={miss} />}
        {step.kind === "syllables-meet" && <SyllablesMeet key={`${part}-${idx}`} letter={step.letter} syllables={step.syllables} onNext={next} />}
        {step.kind === "read-syllable" && <ReadSyllable key={`${part}-${idx}`} syllable={step.syllable} options={step.options} onRight={next} onWrong={miss} />}
        {step.kind === "hear-syllable" && <HearSyllable key={`${part}-${idx}`} syllable={step.syllable} options={step.options} onRight={next} onWrong={miss} />}
        {step.kind === "read-word" && <ReadWord key={`${part}-${idx}`} word={step.word} options={step.options} onRight={next} onWrong={miss} />}
        {step.kind === "build-phrase" && <BuildPhrase key={`${part}-${idx}`} phrase={step.phrase} onRight={next} onWrong={miss} />}
      </div>
    </div>
    </OlderContext.Provider>
  )
}

/* ---------- Pieces ---------- */

function HebrewWord({ word, className }: { word: KidsWord; className?: string }) {
  return <span className={cn("font-hebrew font-semibold text-ink", className)} dir="rtl">{word.he}</span>
}

/** Reading in Russian letters for children who don't read Hebrew yet; nothing for readers */
function YoungTranslit({ text, className }: { text: string; className?: string }) {
  const older = useContext(OlderContext)
  if (older || !text) return null
  return <span className={cn("block italic text-ink-2", className)}>{text}</span>
}

function Prompt({ children }: { children: React.ReactNode }) {
  return <p className="mb-5 text-center text-[24px] font-semibold text-ink">{children}</p>
}

function Meet({ step, onNext }: { step: Extract<KidsStep, { kind: "meet" }>; onNext: () => void }) {
  const w = step.word
  return (
    <div className="flex w-full flex-col items-center text-center">
      <p className="text-sm font-medium text-ink-2">Новое слово {step.index + 1} из {step.total}</p>
      <div className={cn("kids-pop mt-4 flex h-48 w-48 items-center justify-center rounded-[40px] shadow-sm", TILE_COLORS[step.index % TILE_COLORS.length])}>
        <span className="text-[110px] leading-none" aria-hidden="true">{w.emoji}</span>
      </div>
      <div className="mt-6 flex items-center gap-4">
        <HebrewWord word={w} className="text-[52px] leading-tight" />
      </div>
      <Translit text={w.translit} className="mt-1 text-[20px]" />
      <p className="mt-1 text-[24px] text-ink">{w.ru}</p>
      <button type="button" onClick={onNext} className="ds-press mt-8 inline-flex h-16 items-center rounded-full bg-emerald-500 px-12 text-[22px] font-semibold text-white shadow-lg hover:bg-emerald-600">
        Дальше ▶
      </button>
    </div>
  )
}

/** Shared tap logic: wrong taps wiggle and stay marked, the right one turns green and moves on */
function useChoice(onRight: () => void, onWrong: () => void) {
  const [wrong, setWrong] = useState<string[]>([])
  const [right, setRight] = useState<string | null>(null)
  function choose(key: string, isRight: boolean) {
    if (right) return
    if (isRight) {
      setRight(key)
      chime(true)
      setTimeout(onRight, 900)
    } else if (!wrong.includes(key)) {
      setWrong((w) => [...w, key])
      onWrong()
    }
  }
  return { wrong, right, choose }
}

function PickPicture({ word, options, onRight, onWrong }: { word: KidsWord; options: KidsWord[]; onRight: () => void; onWrong: () => void }) {
  const { wrong, right, choose } = useChoice(onRight, onWrong)
  return (
    <div className="flex w-full flex-col items-center">
      <Prompt>Найди картинку!</Prompt>
      <div className="flex flex-col items-center">
        <HebrewWord word={word} className="text-[48px]" />
        <YoungTranslit text={word.translit} className="text-[20px]" />
      </div>
      <div className="mt-8 grid w-full max-w-xl grid-cols-3 gap-3 sm:gap-5">
        {options.map((o, i) => (
          <button
            key={o.he}
            type="button"
            onClick={() => choose(o.he, o.he === word.he)}
            aria-label={o.ru}
            className={cn(
              "ds-press flex aspect-square items-center justify-center rounded-[32px] border-4 text-[64px] shadow-sm transition-colors sm:text-[80px]",
              right === o.he ? "border-emerald-500 bg-emerald-100" : wrong.includes(o.he) ? "kids-shake border-rose-300 bg-rose-50 opacity-50" : cn("border-transparent", TILE_COLORS[i % TILE_COLORS.length]),
            )}
          >
            {o.emoji}
          </button>
        ))}
      </div>
    </div>
  )
}

function PickWord({ word, options, onRight, onWrong }: { word: KidsWord; options: KidsWord[]; onRight: () => void; onWrong: () => void }) {
  const { wrong, right, choose } = useChoice(onRight, onWrong)
  return (
    <div className="flex w-full flex-col items-center">
      <Prompt>Как это на иврите?</Prompt>
      <div className="kids-pop flex h-40 w-40 items-center justify-center rounded-[36px] bg-amber-100 text-[96px] shadow-sm">{word.emoji}</div>
      <div className="mt-8 flex w-full max-w-md flex-col gap-3">
        {options.map((o) => (
          <div key={o.he} className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => choose(o.he, o.he === word.he)}
              className={cn(
                "ds-press flex h-16 flex-1 items-center justify-center rounded-[24px] border-4 bg-white shadow-sm",
                right === o.he ? "border-emerald-500 bg-emerald-50" : wrong.includes(o.he) ? "kids-shake border-rose-300 opacity-50" : "border-transparent",
              )}
            >
              <span className="flex flex-col items-center leading-tight">
                <HebrewWord word={o} className="text-[34px]" />
                <YoungTranslit text={o.translit} className="text-[14px]" />
              </span>
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

function Pairs({ words, onDone, onWrong }: { words: KidsWord[]; onDone: () => void; onWrong: () => void }) {
  // Cards are dealt once per screen; the order is random but fixed while the child plays
  const [cards] = useState(() =>
    words
      .flatMap((w) => [{ id: `p-${w.he}`, word: w, face: "picture" as const }, { id: `w-${w.he}`, word: w, face: "word" as const }])
      .map((c, i, arr) => ({ ...c, order: (i * 5 + arr.length) % arr.length })) // deterministic deal: no hydration mismatch
      .sort((a, b) => a.order - b.order),
  )
  const [open, setOpen] = useState<string[]>([])
  const [matched, setMatched] = useState<string[]>([])
  // Six pairs go in two rows of six on wider screens so the whole board fits
  const big = cards.length > 8

  function flip(id: string) {
    if (open.length === 2 || open.includes(id) || matched.includes(id)) return
    const nowOpen = [...open, id]
    setOpen(nowOpen)
    if (nowOpen.length < 2) return
    const [a, b] = nowOpen.map((x) => cards.find((c) => c.id === x)!)
    if (a.word.he === b.word.he) {
      const all = [...matched, a.id, b.id]
      setTimeout(() => {
        setMatched(all)
        setOpen([])
        chime(true)
        if (all.length === cards.length) setTimeout(onDone, 700)
      }, 400)
    } else {
      onWrong()
      setTimeout(() => setOpen([]), 1000)
    }
  }

  return (
    <div className="flex w-full flex-col items-center">
      <Prompt>Найди пары!</Prompt>
      <div className={cn("grid w-full gap-2.5 sm:gap-4", big ? "max-w-3xl grid-cols-4 sm:grid-cols-6" : "max-w-xl grid-cols-4")}>
        {cards.map((c) => {
          const shown = open.includes(c.id) || matched.includes(c.id)
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => flip(c.id)}
              aria-label={shown ? (c.face === "picture" ? c.word.ru : c.word.he) : "Закрытая карточка"}
              className={cn(
                "ds-press flex items-center", big ? "aspect-square" : "aspect-[3/4]", " justify-center rounded-[22px] border-4 shadow-sm transition-colors",
                matched.includes(c.id) ? "border-emerald-400 bg-emerald-50" : shown ? "border-sky-300 bg-white" : "border-transparent bg-sky-400",
              )}
            >
              {shown
                ? c.face === "picture" ? <span className="text-[44px] sm:text-[56px]">{c.word.emoji}</span> : <HebrewWord word={c.word} className="text-[22px] sm:text-[30px]" />
                : <span className="text-[30px] text-white">?</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const BALLOON_COLORS = ["bg-rose-300", "bg-sky-300", "bg-amber-300", "bg-emerald-300", "bg-orange-300"]

function Balloons({ word, options, onRight, onWrong }: { word: KidsWord; options: KidsWord[]; onRight: () => void; onWrong: () => void }) {
  const { wrong, right, choose } = useChoice(onRight, onWrong)
  return (
    <div className="flex w-full flex-col items-center">
      <Prompt>Лопни шарик!</Prompt>
      <div className="flex flex-col items-center">
        <HebrewWord word={word} className="text-[44px]" />
        <YoungTranslit text={word.translit} className="text-[20px]" />
      </div>
      <div className="mt-10 flex flex-wrap justify-center gap-4 sm:gap-6">
        {options.map((o, i) => (
          <button
            key={o.he}
            type="button"
            onClick={() => choose(o.he, o.he === word.he)}
            aria-label={o.ru}
            className={cn(
              "kids-float relative flex h-24 w-20 items-center justify-center rounded-[50%] text-[44px] shadow-md sm:h-28 sm:w-24 sm:text-[52px]",
              BALLOON_COLORS[i % BALLOON_COLORS.length],
              right === o.he && "kids-burst",
              wrong.includes(o.he) && "kids-shake opacity-40",
            )}
            style={{ animationDelay: `${i * 0.35}s` }}
          >
            {o.emoji}
            <span className="absolute -bottom-5 left-1/2 h-5 w-px bg-ink-3" aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  )
}

function Confetti() {
  const bits = ["🎉", "⭐", "🎈", "✨", "🌟", "🎊"]
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {Array.from({ length: 18 }, (_, i) => (
        <span
          key={i}
          className="kids-confetti absolute top-[-40px] text-[28px]"
          style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 0.25}s` }}
        >
          {bits[i % bits.length]}
        </span>
      ))}
    </div>
  )
}

/* ---------- Alphabet games ---------- */

function Glyph({ letter, className }: { letter: string; className?: string }) {
  return <span className={cn("font-hebrew font-semibold leading-none text-ink", className)} dir="rtl">{letter}</span>
}

/** The picture word with its first letter coloured, so the child sees where the letter is */
function WordWithFirst({ he, className }: { he: string; className?: string }) {
  const [first, rest] = splitFirstLetter(he)
  return (
    <span className={cn("font-hebrew font-semibold text-ink", className)} dir="rtl">
      <span className="text-rose-500">{first}</span>{rest}
    </span>
  )
}

function MeetLetter({ step, onNext }: { step: Extract<KidsLetterStep, { kind: "meet-letter" }>; onNext: () => void }) {
  const l = step.letter
  return (
    <div className="flex w-full flex-col items-center text-center">
      <p className="text-sm font-medium text-ink-2">Новая буква {step.index + 1} из {step.total}</p>
      <div className={cn("kids-pop mt-4 flex h-48 w-48 items-center justify-center rounded-[40px] shadow-sm", TILE_COLORS[step.index % TILE_COLORS.length])}>
        <Glyph letter={l.letter} className="text-[130px]" />
      </div>
      <div className="mt-5 flex items-center gap-3">
        <span className="text-[36px] font-semibold text-ink">{l.name}</span>
      </div>
      <p className="mt-1 text-[17px] text-ink-2">звук: {l.sound}</p>
      <div className="mt-5 flex items-center gap-4 rounded-[28px] bg-white/80 px-5 py-3 shadow-sm">
        <span className="text-[52px] leading-none" aria-hidden="true">{l.word.emoji}</span>
        <div className="text-start">
          <WordWithFirst he={l.word.he} className="text-[34px]" />
          <p className="text-[15px] text-ink-2">{l.word.translit} — {l.word.ru}</p>
        </div>
      </div>
      <button type="button" onClick={onNext} className="ds-press mt-7 inline-flex h-16 items-center rounded-full bg-emerald-500 px-12 text-[22px] font-semibold text-white shadow-lg hover:bg-emerald-600">
        Дальше ▶
      </button>
    </div>
  )
}

function LetterTiles({ options, onPick, right, wrong }: { options: KidsLetter[]; onPick: (l: KidsLetter) => void; right: string | null; wrong: string[] }) {
  return (
    <div className="mt-8 grid w-full max-w-xl grid-cols-3 gap-3 sm:gap-5">
      {options.map((o, i) => (
        <button
          key={o.letter}
          type="button"
          onClick={() => onPick(o)}
          aria-label={`Буква ${o.name}`}
          className={cn(
            "ds-press flex aspect-square items-center justify-center rounded-[32px] border-4 shadow-sm transition-colors",
            right === o.letter ? "border-emerald-500 bg-emerald-100" : wrong.includes(o.letter) ? "kids-shake border-rose-300 bg-rose-50 opacity-50" : cn("border-transparent", TILE_COLORS[i % TILE_COLORS.length]),
          )}
        >
          <Glyph letter={o.letter} className="text-[72px] sm:text-[88px]" />
        </button>
      ))}
    </div>
  )
}

function FindLetter({ letter, options, onRight, onWrong }: { letter: KidsLetter; options: KidsLetter[]; onRight: () => void; onWrong: () => void }) {
  const { wrong, right, choose } = useChoice(onRight, onWrong)
  return (
    <div className="flex w-full flex-col items-center">
      <Prompt>Найди букву!</Prompt>
      <div className="flex items-center gap-4">
        <span className="text-[40px] font-semibold text-ink">{letter.name}</span>
      </div>
      <LetterTiles options={options} right={right} wrong={wrong} onPick={(o) => choose(o.letter, o.letter === letter.letter)} />
    </div>
  )
}

function NameLetter({ letter, options, onRight, onWrong }: { letter: KidsLetter; options: KidsLetter[]; onRight: () => void; onWrong: () => void }) {
  const { wrong, right, choose } = useChoice(onRight, onWrong)
  return (
    <div className="flex w-full flex-col items-center">
      <Prompt>Как зовут эту букву?</Prompt>
      <div className="kids-pop flex h-40 w-40 items-center justify-center rounded-[36px] bg-amber-100 shadow-sm">
        <Glyph letter={letter.letter} className="text-[110px]" />
      </div>
      <div className="mt-8 flex w-full max-w-md flex-col gap-3">
        {options.map((o) => (
          <div key={o.letter} className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => choose(o.letter, o.letter === letter.letter)}
              className={cn(
                "ds-press flex h-16 flex-1 items-center justify-center rounded-[24px] border-4 bg-white text-[28px] font-semibold text-ink shadow-sm",
                right === o.letter ? "border-emerald-500 bg-emerald-50" : wrong.includes(o.letter) ? "kids-shake border-rose-300 opacity-50" : "border-transparent",
              )}
            >
              {o.name}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

function FirstLetter({ letter, options, onRight, onWrong }: { letter: KidsLetter; options: KidsLetter[]; onRight: () => void; onWrong: () => void }) {
  const { wrong, right, choose } = useChoice(onRight, onWrong)
  return (
    <div className="flex w-full flex-col items-center">
      <Prompt>С какой буквы начинается?</Prompt>
      <div className="flex items-center gap-4">
        <span className="kids-pop flex h-32 w-32 items-center justify-center rounded-[32px] bg-amber-100 text-[80px] shadow-sm" aria-hidden="true">{letter.word.emoji}</span>
        <div className="flex flex-col items-center gap-2">
          <span className="font-hebrew text-[40px] font-semibold text-ink" dir="rtl">{letter.word.he}</span>
        </div>
      </div>
      <LetterTiles options={options} right={right} wrong={wrong} onPick={(o) => choose(o.letter, o.letter === letter.letter)} />
    </div>
  )
}

function LetterPairs({ letters, onDone, onWrong }: { letters: KidsLetter[]; onDone: () => void; onWrong: () => void }) {
  const [cards] = useState(() =>
    letters
      .flatMap((l) => [{ id: `g-${l.letter}`, l, face: "letter" as const }, { id: `p-${l.letter}`, l, face: "picture" as const }])
      .map((c, i, arr) => ({ ...c, order: (i * 5) % arr.length }))
      .sort((a, b) => a.order - b.order),
  )
  const [open, setOpen] = useState<string[]>([])
  const [matched, setMatched] = useState<string[]>([])

  function flip(id: string) {
    if (open.length === 2 || open.includes(id) || matched.includes(id)) return
    const nowOpen = [...open, id]
    setOpen(nowOpen)
    if (nowOpen.length < 2) return
    const [a, b] = nowOpen.map((x) => cards.find((c) => c.id === x)!)
    if (a.l.letter === b.l.letter) {
      const all = [...matched, a.id, b.id]
      setTimeout(() => {
        setMatched(all)
        setOpen([])
        chime(true)
        if (all.length === cards.length) setTimeout(onDone, 700)
      }, 400)
    } else {
      onWrong()
      setTimeout(() => setOpen([]), 1000)
    }
  }

  return (
    <div className="flex w-full flex-col items-center">
      <Prompt>Буква и картинка!</Prompt>
      <p className="-mt-3 mb-4 text-center text-sm text-ink-2">Картинка начинается с этой буквы</p>
      <div className={cn("grid w-full max-w-xl gap-2.5 sm:gap-4", cards.length > 6 ? "grid-cols-4" : "grid-cols-3")}>
        {cards.map((c) => {
          const shown = open.includes(c.id) || matched.includes(c.id)
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => flip(c.id)}
              aria-label={shown ? (c.face === "letter" ? `Буква ${c.l.name}` : c.l.word.ru) : "Закрытая карточка"}
              className={cn(
                "ds-press flex aspect-[3/4] items-center justify-center rounded-[22px] border-4 shadow-sm",
                matched.includes(c.id) ? "border-emerald-400 bg-emerald-50" : shown ? "border-sky-300 bg-white" : "border-transparent bg-violet-300",
              )}
            >
              {shown
                ? c.face === "letter" ? <Glyph letter={c.l.letter} className="text-[52px] sm:text-[64px]" /> : <span className="text-[44px] sm:text-[56px]">{c.l.word.emoji}</span>
                : <span className="text-[30px] text-white">?</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function LetterBalloons({ letter, options, onRight, onWrong }: { letter: KidsLetter; options: KidsLetter[]; onRight: () => void; onWrong: () => void }) {
  const { wrong, right, choose } = useChoice(onRight, onWrong)
  return (
    <div className="flex w-full flex-col items-center">
      <Prompt>Лопни шарик с буквой!</Prompt>
      <div className="flex items-center gap-4">
        <span className="text-[40px] font-semibold text-ink">{letter.name}</span>
      </div>
      <div className="mt-10 flex flex-wrap justify-center gap-4 sm:gap-6">
        {options.map((o, i) => (
          <button
            key={o.letter}
            type="button"
            onClick={() => choose(o.letter, o.letter === letter.letter)}
            aria-label={`Шарик с буквой ${o.name}`}
            className={cn(
              "kids-float relative flex h-24 w-20 items-center justify-center rounded-[50%] shadow-md sm:h-28 sm:w-24",
              BALLOON_COLORS[i % BALLOON_COLORS.length],
              right === o.letter && "kids-burst",
              wrong.includes(o.letter) && "kids-shake opacity-40",
            )}
            style={{ animationDelay: `${i * 0.35}s` }}
          >
            <Glyph letter={o.letter} className="text-[48px] sm:text-[56px]" />
            <span className="absolute -bottom-5 left-1/2 h-5 w-px bg-ink-3" aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  )
}

/* ---------- More games for the long lesson ---------- */

function YesNo({ onPick, right, wrong }: { onPick: (yes: boolean) => void; right: string | null; wrong: string[] }) {
  const btn = (key: "yes" | "no", label: string, color: string) => (
    <button
      type="button"
      onClick={() => onPick(key === "yes")}
      className={cn(
        "ds-press flex h-20 flex-1 items-center justify-center gap-2 rounded-[28px] border-4 text-[26px] font-semibold shadow-sm",
        right === key ? "border-emerald-500 bg-emerald-100 text-ink" : wrong.includes(key) ? "kids-shake border-rose-300 bg-rose-50 opacity-50" : cn("border-transparent text-white", color),
      )}
    >
      {label}
    </button>
  )
  return (
    <div className="mt-8 flex w-full max-w-md gap-4">
      {btn("yes", "✅ Да", "bg-emerald-500")}
      {btn("no", "❌ Нет", "bg-rose-400")}
    </div>
  )
}

function TrueFalse({ word, shown, onRight, onWrong }: { word: KidsWord; shown: KidsWord; onRight: () => void; onWrong: () => void }) {
  const { wrong, right, choose } = useChoice(onRight, onWrong)
  const isTrue = shown.he === word.he
  return (
    <div className="flex w-full flex-col items-center">
      <Prompt>Правильно или нет?</Prompt>
      <div className="kids-pop flex h-40 w-40 items-center justify-center rounded-[36px] bg-sky-100 text-[96px] shadow-sm">{word.emoji}</div>
      <div className="mt-5 flex flex-col items-center">
        <HebrewWord word={shown} className="text-[44px]" />
        <YoungTranslit text={shown.translit} className="text-[20px]" />
      </div>
      <YesNo right={right} wrong={wrong} onPick={(yes) => choose(yes ? "yes" : "no", yes === isTrue)} />
    </div>
  )
}

function SayIt({ word, onNext }: { word: KidsWord; onNext: () => void }) {
  return (
    <div className="flex w-full flex-col items-center text-center">
      <Prompt>Скажи вслух! 🎤</Prompt>
      <div className="kids-pop flex h-40 w-40 items-center justify-center rounded-[36px] bg-rose-100 text-[96px] shadow-sm">{word.emoji}</div>
      <div className="mt-5 flex items-center gap-4">
        <HebrewWord word={word} className="text-[48px]" />
      </div>
      <Translit text={word.translit} className="mt-1 text-[22px]" />
      <button type="button" onClick={() => { chime(true); onNext() }}
        className="ds-press mt-8 inline-flex h-16 items-center rounded-full bg-emerald-500 px-10 text-[22px] font-semibold text-white shadow-lg hover:bg-emerald-600">
        Сказал(а)! ✓
      </button>
    </div>
  )
}

function Trace({ letter, onNext }: { letter: KidsLetter; onNext: () => void }) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const [drawing, setDrawing] = useState(false)

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * e.currentTarget.width, ((e.clientY - r.top) / r.height) * e.currentTarget.height] as const
  }
  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    const ctx = e.currentTarget.getContext("2d")
    if (!ctx) return
    e.currentTarget.setPointerCapture(e.pointerId)
    ctx.lineWidth = 26
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.strokeStyle = "#10b981"
    ctx.beginPath()
    ctx.moveTo(...point(e))
    setDrawing(true)
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing) return
    const ctx = e.currentTarget.getContext("2d")
    ctx?.lineTo(...point(e))
    ctx?.stroke()
  }

  return (
    <div className="flex w-full flex-col items-center">
      <Prompt>Нарисуй букву {letter.name}!</Prompt>
      <div className="relative aspect-square w-[min(320px,80vw)] overflow-hidden rounded-[36px] bg-white shadow-sm">
        <span className="font-hebrew pointer-events-none absolute inset-0 flex items-center justify-center text-[240px] font-semibold leading-none text-ink/10" aria-hidden="true">
          {letter.letter}
        </span>
        <canvas
          ref={setCanvas}
          width={640}
          height={640}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={() => setDrawing(false)}
          onPointerCancel={() => setDrawing(false)}
          className="absolute inset-0 h-full w-full touch-none"
          aria-label={`Поле для рисования буквы ${letter.name}`}
        />
      </div>
      <div className="mt-6 flex gap-3">
        <button type="button" onClick={() => canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height)}
          className="ds-press inline-flex h-14 items-center rounded-full bg-white px-6 text-[18px] font-semibold text-ink shadow-sm">
          🧽 Стереть
        </button>
        <button type="button" onClick={() => { chime(true); onNext() }}
          className="ds-press inline-flex h-14 items-center rounded-full bg-emerald-500 px-8 text-[20px] font-semibold text-white shadow-lg hover:bg-emerald-600">
          Готово ✓
        </button>
      </div>
    </div>
  )
}

function LetterTrueFalse({ letter, shown, onRight, onWrong }: { letter: KidsLetter; shown: KidsLetter; onRight: () => void; onWrong: () => void }) {
  const { wrong, right, choose } = useChoice(onRight, onWrong)
  const isTrue = shown.letter === letter.letter
  return (
    <div className="flex w-full flex-col items-center text-center">
      <Prompt>Правильно или нет?</Prompt>
      <div className="flex items-center gap-4">
        <span className="kids-pop flex h-28 w-28 items-center justify-center rounded-[30px] bg-amber-100 text-[70px] shadow-sm" aria-hidden="true">{shown.word.emoji}</span>
        <div className="flex flex-col items-center gap-2">
          <span className="font-hebrew text-[36px] font-semibold text-ink" dir="rtl">{shown.word.he}</span>
        </div>
      </div>
      <p className="mt-5 text-[22px] text-ink">начинается с буквы</p>
      <Glyph letter={letter.letter} className="mt-2 text-[90px]" />
      <YesNo right={right} wrong={wrong} onPick={(yes) => choose(yes ? "yes" : "no", yes === isTrue)} />
    </div>
  )
}

/* ---------- Movement breaks between the parts ---------- */

const COUNT_HE = ["אַחַת", "שְׁתַּיִם", "שָׁלוֹשׁ", "אַרְבַּע", "חָמֵשׁ", "שֵׁשׁ", "שֶׁבַע", "שְׁמוֹנֶה", "תֵּשַׁע", "עֶשֶׂר"]

function BreakScreen({ brk, partDone, partsTotal, onContinue }: { brk: KidsBreak; partDone: number; partsTotal: number; onContinue: () => void }) {
  const [tick, setTick] = useState(-1)
  const steps = brk.kind === "count" ? brk.upTo : brk.kind === "air-draw" ? brk.letters.length : 0
  const running = tick >= 0 && tick < steps

  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setTick((n) => n + 1), brk.kind === "count" ? 1700 : 3500)
    return () => clearTimeout(t)
  }, [running, tick, brk.kind])

  return (
    <div className="flex min-h-[calc(100dvh-7rem)] flex-col items-center justify-center px-5 py-10 text-center">
      <p className="text-[28px] font-semibold text-ink">Часть {partDone} из {partsTotal} пройдена! 🎉</p>
      <p className="mt-1 text-[20px] text-ink-2">А теперь — разминка!</p>

      {brk.kind === "count" && (
        <>
          <p className="mt-6 text-[22px] font-semibold text-ink">Прыгаем и считаем на иврите! 🤸</p>
          <div className="mt-4 flex h-44 w-44 items-center justify-center rounded-full bg-amber-200 shadow-inner">
            {running
              ? <span key={tick} className="kids-pop flex flex-col items-center"><span className="text-[64px] font-semibold leading-none text-ink">{tick + 1}</span><span className="font-hebrew text-[28px] text-ink" dir="rtl">{COUNT_HE[tick]}</span></span>
              : <span className="text-[64px]" aria-hidden="true">🤸</span>}
          </div>
        </>
      )}

      {brk.kind === "air-draw" && (
        <>
          <p className="mt-6 text-[22px] font-semibold text-ink">Нарисуй букву в воздухе большим пальцем! ✍️</p>
          <div className="mt-4 flex h-44 w-44 items-center justify-center rounded-full bg-sky-200 shadow-inner">
            {running
              ? <Glyph key={tick} letter={brk.letters[tick]} className="kids-pop text-[110px]" />
              : <span className="text-[64px]" aria-hidden="true">✍️</span>}
          </div>
        </>
      )}

      {brk.kind === "find-home" && (
        <>
          <p className="mt-6 max-w-md text-[22px] font-semibold text-ink">Найди дома что-нибудь из урока, принеси и назови на иврите! 🏃</p>
          <div className="mt-4 flex max-w-md flex-wrap justify-center gap-2 text-[40px]">
            {brk.emojis.map((e, i) => <span key={i} className="kids-float" style={{ animationDelay: `${i * 0.2}s` }}>{e}</span>)}
          </div>
        </>
      )}

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {steps > 0 && !running && (
          <button type="button" onClick={() => setTick(0)}
            className="ds-press inline-flex h-14 items-center rounded-full bg-sky-500 px-8 text-[20px] font-semibold text-white hover:bg-sky-600">
            {tick < 0 ? "Начать ▶" : "Ещё раз 🔁"}
          </button>
        )}
        <button type="button" onClick={onContinue}
          className="ds-press inline-flex h-14 items-center rounded-full bg-emerald-500 px-8 text-[20px] font-semibold text-white shadow-lg hover:bg-emerald-600">
          Дальше: часть {partDone + 1} ▶
        </button>
      </div>
    </div>
  )
}

/* ---------- Older children (8–10) ---------- */

/** The reading in Russian letters: always shown to little ones, a hint for children who read Hebrew */
function Translit({ text, className }: { text: string; className?: string }) {
  const older = useContext(OlderContext)
  const [open, setOpen] = useState(false)
  if (!text) return null
  if (!older || open) return <p className={cn("italic text-ink-2", className)}>{text}</p>
  return (
    <button type="button" onClick={() => setOpen(true)} className="mt-2 rounded-full bg-white/80 px-4 py-1.5 text-sm font-medium text-ink-2 shadow-sm hover:text-ink">
      👀 Подсказка: как читается
    </button>
  )
}

function SyllablesMeet({ letter, syllables, onNext }: { letter: KidsLetter; syllables: KidsSyllable[]; onNext: () => void }) {
  return (
    <div className="flex w-full flex-col items-center text-center">
      <Prompt>Читаем слоги с буквой {letter.name}</Prompt>
      <p className="-mt-3 mb-5 text-[15px] text-ink-2">Огласовка под буквой или рядом с ней говорит, какой звук после неё. Прочитай каждый слог вслух!</p>
      <div className="flex flex-wrap justify-center gap-3" dir="rtl">
        {syllables.map((s, i) => (
          <div
            key={s.he}
            className={cn("kids-pop flex w-24 flex-col items-center rounded-[26px] py-3 shadow-sm sm:w-28", TILE_COLORS[i % TILE_COLORS.length])}
            style={{ animationDelay: `${i * 0.08}s` }}
          >
            <span className="font-hebrew text-[56px] font-semibold leading-tight text-ink">{s.he}</span>
            <span className="text-[20px] font-semibold text-ink-2" dir="ltr">{s.ru}</span>
          </div>
        ))}
      </div>
      <button type="button" onClick={onNext} className="ds-press mt-8 inline-flex h-16 items-center rounded-full bg-emerald-500 px-12 text-[22px] font-semibold text-white shadow-lg hover:bg-emerald-600">
        Дальше ▶
      </button>
    </div>
  )
}

function ReadSyllable({ syllable, options, onRight, onWrong }: { syllable: KidsSyllable; options: KidsSyllable[]; onRight: () => void; onWrong: () => void }) {
  const { wrong, right, choose } = useChoice(onRight, onWrong)
  return (
    <div className="flex w-full flex-col items-center">
      <Prompt>Как читается?</Prompt>
      <div className="kids-pop flex h-40 w-40 items-center justify-center rounded-[36px] bg-amber-100 shadow-sm">
        <span className="font-hebrew text-[90px] font-semibold leading-none text-ink" dir="rtl">{syllable.he}</span>
      </div>
      <div className="mt-8 grid w-full max-w-md grid-cols-3 gap-3">
        {options.map((o) => (
          <button
            key={o.he}
            type="button"
            onClick={() => { choose(o.he, o.he === syllable.he) }}
            className={cn(
              "ds-press flex h-20 items-center justify-center rounded-[24px] border-4 bg-white text-[30px] font-semibold text-ink shadow-sm",
              right === o.he ? "border-emerald-500 bg-emerald-50" : wrong.includes(o.he) ? "kids-shake border-rose-300 opacity-50" : "border-transparent",
            )}
          >
            {o.ru}
          </button>
        ))}
      </div>
    </div>
  )
}

function HearSyllable({ syllable, options, onRight, onWrong }: { syllable: KidsSyllable; options: KidsSyllable[]; onRight: () => void; onWrong: () => void }) {
  const { wrong, right, choose } = useChoice(onRight, onWrong)
  return (
    <div className="flex w-full flex-col items-center">
      <Prompt>Найди слог «{syllable.ru}»</Prompt>
      <div className="mt-8 grid w-full max-w-xl grid-cols-3 gap-3 sm:gap-5" dir="rtl">
        {options.map((o, i) => (
          <button
            key={o.he}
            type="button"
            onClick={() => choose(o.he, o.he === syllable.he)}
            aria-label={`Слог ${o.ru}`}
            className={cn(
              "ds-press flex aspect-square items-center justify-center rounded-[32px] border-4 shadow-sm",
              right === o.he ? "border-emerald-500 bg-emerald-100" : wrong.includes(o.he) ? "kids-shake border-rose-300 bg-rose-50 opacity-50" : cn("border-transparent", TILE_COLORS[i % TILE_COLORS.length]),
            )}
          >
            <span className="font-hebrew text-[60px] font-semibold leading-none text-ink sm:text-[72px]">{o.he}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function ReadWord({ word, options, onRight, onWrong }: { word: KidsWord; options: KidsWord[]; onRight: () => void; onWrong: () => void }) {
  const { wrong, right, choose } = useChoice(onRight, onWrong)
  return (
    <div className="flex w-full flex-col items-center">
      <Prompt>Прочитай и найди картинку!</Prompt>
      <div className="kids-pop rounded-[30px] bg-white px-8 py-4 shadow-sm">
        <HebrewWord word={word} className="text-[56px]" />
      </div>
      {right && <p className="mt-2 text-[18px] text-ink-2">{word.translit} — {word.ru}</p>}
      <div className="mt-8 grid w-full max-w-xl grid-cols-3 gap-3 sm:gap-5">
        {options.map((o, i) => (
          <button
            key={o.he}
            type="button"
            onClick={() => { choose(o.he, o.he === word.he) }}
            aria-label={o.ru}
            className={cn(
              "ds-press flex aspect-square items-center justify-center rounded-[32px] border-4 text-[64px] shadow-sm sm:text-[80px]",
              right === o.he ? "border-emerald-500 bg-emerald-100" : wrong.includes(o.he) ? "kids-shake border-rose-300 bg-rose-50 opacity-50" : cn("border-transparent", TILE_COLORS[(i + 1) % TILE_COLORS.length]),
            )}
          >
            {o.emoji}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Word cards dealt in a fixed, never-correct order, so server and browser show the same thing */
function dealCards(tokens: string[]) {
  const cards = tokens.map((text, i) => ({ id: i, text }))
  if (cards.length < 2) return cards
  const shift = Math.ceil(cards.length / 2)
  const dealt = [...cards.slice(shift), ...cards.slice(0, shift)]
  return dealt.every((c, i) => c.id === i) ? [...cards].reverse() : dealt
}

function BuildPhrase({ phrase, onRight, onWrong }: { phrase: KidsWord; onRight: () => void; onWrong: () => void }) {
  const tokens = phrase.he.trim().split(/\s+/)
  const [cards] = useState(() => dealCards(tokens))
  const [placed, setPlaced] = useState<number[]>([])
  const [state, setState] = useState<"build" | "right" | "wrong">("build")

  function place(id: number) {
    if (state !== "build" || placed.includes(id)) return
    const next = [...placed, id]
    setPlaced(next)
    if (next.length < cards.length) return
    const built = next.map((i) => cards.find((c) => c.id === i)!.text).join(" ")
    if (built === tokens.join(" ")) {
      setState("right")
      chime(true)
      setTimeout(onRight, 1800)
    } else {
      setState("wrong")
      onWrong()
      setTimeout(() => { setPlaced([]); setState("build") }, 1100)
    }
  }

  return (
    <div className="flex w-full flex-col items-center text-center">
      <Prompt>Собери фразу!</Prompt>
      <div className="flex items-center gap-3">
        <span className="text-[48px] leading-none" aria-hidden="true">{phrase.emoji}</span>
        <p className="text-[24px] font-semibold text-ink">«{phrase.ru}»</p>
      </div>

      <div
        dir="rtl"
        className={cn(
          "mt-6 flex min-h-[84px] w-full max-w-2xl flex-wrap items-center justify-center gap-2 rounded-[28px] border-4 border-dashed px-3 py-3",
          state === "right" ? "border-emerald-400 bg-emerald-50" : state === "wrong" ? "kids-shake border-rose-300 bg-rose-50" : "border-sky-300 bg-white/70",
        )}
      >
        {placed.length === 0 && <span className="text-[16px] text-ink-3" dir="ltr">Нажимай на слова по порядку — справа налево</span>}
        {placed.map((id) => (
          <span key={id} className="kids-pop rounded-[18px] bg-white px-4 py-2 shadow-sm">
            <span className="font-hebrew text-[32px] font-semibold text-ink">{cards.find((c) => c.id === id)!.text}</span>
          </span>
        ))}
      </div>
      {state === "right" && <Translit text={phrase.translit} className="mt-2 text-[20px]" />}

      <div dir="rtl" className="mt-6 flex flex-wrap justify-center gap-3">
        {cards.map((c, i) => (
          <button
            key={c.id}
            type="button"
            onClick={() => place(c.id)}
            disabled={placed.includes(c.id)}
            className={cn(
              "ds-press rounded-[20px] px-5 py-3 shadow-sm transition-opacity",
              TILE_COLORS[i % TILE_COLORS.length],
              placed.includes(c.id) && "opacity-25",
            )}
          >
            <span className="font-hebrew text-[34px] font-semibold text-ink">{c.text}</span>
          </button>
        ))}
      </div>
      {placed.length > 0 && state === "build" && (
        <button type="button" onClick={() => setPlaced([])} className="mt-5 text-[16px] font-medium text-ink-2 underline underline-offset-2">
          Начать заново
        </button>
      )}
    </div>
  )
}
