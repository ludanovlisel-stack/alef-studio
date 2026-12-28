"use client"

import { createContext, useContext, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Volume2, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { talkAudioKey } from "@/lib/talk"
import type { PlayArt, Say } from "@/lib/kids-play"
import "@/app/cabinet-sea.css"
import "./play.css"

/** older — a child who reads: the reading in Russian letters is a hint; audio — recordings by phrase, may be empty */
export const PlayContext = createContext<{ older: boolean; audio: Record<string, string>; backHref: string; onDone?: () => void; /** Only in a mission: experience points instead of stars */ points?: Points }>({ older: false, audio: {}, backHref: "/" })

export interface Points { xp: number; /** clean — done without a mistake or a hint */ gain: (clean: boolean) => void; restart: () => void }

export const sandBtn = "ds-press lx-btn-sand inline-flex min-h-14 items-center justify-center gap-2 rounded-full px-8 text-lead font-semibold shadow-lg"
export const paperBtn = "ds-press lx-play-paper inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 text-body font-semibold"

/** A whole-screen place of its own: every kind of play has another scene behind it */
export function PlayFrame({ scene, title, progress, children }: { scene: "tale" | "case" | "shop" | "race" | "night" | "kitchen" | "space" | "office" | "sea" | "map" | "beach" | "rail" | "hall" | "city" | "school" | "house"; title: string; progress: number | null; children: React.ReactNode }) {
  const { backHref } = useContext(PlayContext)
  return (
    <div className="lx-cab-sea lx-play relative isolate flex min-h-dvh flex-col">
      <div className="lx-play-bg" data-scene={scene} aria-hidden="true" />
      <header className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 pt-4 sm:px-6">
        <Link href={backHref} aria-label="Выйти из игры" className="ds-press lx-play-paper flex h-12 w-12 shrink-0 items-center justify-center rounded-full"><X className="h-5 w-5" aria-hidden="true" /></Link>
        {progress === null
          ? <span className="flex-1" />
          : <div className="h-4 flex-1 overflow-hidden rounded-full bg-[#0b2a44]/70" role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <div className="h-full rounded-full bg-[linear-gradient(90deg,#f7ddb0,#eab56d)] transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.max(4, progress * 100)}%` }} />
            </div>}
      </header>
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-5 sm:px-6">{children}</div>
    </div>
  )
}

export function Cover({ kind, title, text, art, children }: { kind: string; title: string; text: string; art: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
      <div className="kids-pop">{art}</div>
      <div className="lx-play-paper w-full max-w-xl rounded-[32px] px-6 py-7 sm:px-10">
        <p className="text-body font-semibold text-[#8a4b12]">{kind}</p>
        <h1 className="mt-1 text-balance font-display text-[34px] leading-tight sm:text-[42px]">{title}</h1>
        <p className="mt-3 text-pretty text-[18px] leading-relaxed">{text}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>
      </div>
    </div>
  )
}

export function Finish({ title, text, children, onAgain }: { title: string; text: string; children?: React.ReactNode; onAgain: () => void }) {
  const { backHref, onDone, points } = useContext(PlayContext)
  const done = useRef(false)
  useEffect(() => { if (!done.current) { done.current = true; onDone?.() } }, [onDone])
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <div className="lx-play-paper kids-pop w-full max-w-2xl rounded-[32px] px-6 py-8 sm:px-10">
        {points && <p className="mx-auto mb-3 w-fit rounded-full bg-[#0c4a75] px-5 py-2 text-[22px] font-semibold !text-white">+{points.xp} XP</p>}
        {onDone && !points && <p className="mb-2 text-[40px] leading-none" role="img" aria-label="Три звезды">⭐⭐⭐</p>}
        <h2 className="font-display text-[34px] leading-tight">{title}</h2>
        <p className="mt-2 text-pretty text-[18px]">{text}</p>
        {children}
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button type="button" className={sandBtn} onClick={() => { points?.restart(); onAgain() }}>Ещё раз</button>
          <Link href={backHref} className={cn(paperBtn, "min-h-14 border-2 border-[#d9b98a] px-7")}>{points ? "К миссиям" : "К урокам"}</Link>
        </div>
      </div>
    </div>
  )
}

/** The site's painted pictures */
export function Art({ name, className }: { name: PlayArt | "airport" | "bus" | "boat" | "sport" | "weather"; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/missions/art-${name}@2x.webp`} alt="" className={cn("select-none object-contain", className)} draggable={false} />
}
export function Fox({ className }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/ember/stills/little-ember.v1.webp" alt="" className={cn("select-none object-contain", className)} draggable={false} />
}

/** The listen button: only for what is recorded; auto — heard at once, as it appears */
export function Listen({ he, auto = false }: { he: string; auto?: boolean }) {
  const url = useContext(PlayContext).audio[talkAudioKey(he)]
  const player = useRef<HTMLAudioElement | null>(null)
  function play() {
    player.current?.pause()
    player.current = new Audio(url)
    void player.current.play().catch(() => {})
  }
  useEffect(() => {
    if (!auto || !url) return
    const a = new Audio(url)
    player.current = a
    void a.play().catch(() => {})
    return () => a.pause()
  }, [auto, url])
  if (!url) return null
  return <button type="button" onClick={play} aria-label="Послушать" className="ds-press flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0c4a75] text-white"><Volume2 className="h-6 w-6" aria-hidden="true" /></button>
}

/** Says a phrase when something is pressed, if it is recorded */
export function useVoice() {
  const { audio } = useContext(PlayContext)
  const player = useRef<HTMLAudioElement | null>(null)
  return (he: string) => {
    const url = audio[talkAudioKey(he)]
    if (!url) return
    player.current?.pause()
    player.current = new Audio(url)
    void player.current.play().catch(() => {})
  }
}

/** A Hebrew phrase: heard when it is recorded, read in Russian letters by those who don't read yet, translated on request */
export function Phrase({ say, big = false, center = false, translation = "ask", auto = false }: { say: Say; big?: boolean; center?: boolean; translation?: "ask" | "shown" | "none"; /** Heard at once, as it appears */ auto?: boolean }) {
  const { older } = useContext(PlayContext)
  const [open, setOpen] = useState({ read: false, ru: false })
  const link = "inline-flex min-h-11 items-center text-[15px] font-semibold text-[#0c4a75] underline underline-offset-4"
  return (
    <div className={cn(center && "flex flex-col items-center text-center")}>
      <div className="flex items-center gap-3">
        <Listen he={say.he} auto={auto} />
        <p dir="rtl" lang="he" className={cn("font-hebrew font-semibold leading-snug", big ? "text-[38px] sm:text-[46px]" : "text-[28px] sm:text-[32px]")}>{say.he}</p>
      </div>
      {(!older || open.read) && say.translit && <p className="text-[18px] italic text-[#5b4634]">{say.translit}</p>}
      {(translation === "shown" || open.ru) && <p className="text-[18px]">{say.ru}</p>}
      <div className="flex flex-wrap gap-x-4">
        {older && !open.read && say.translit && <button type="button" className={link} onClick={() => setOpen({ ...open, read: true })}>Как читается</button>}
        {translation === "ask" && !open.ru && <button type="button" className={link} onClick={() => setOpen({ ...open, ru: true })}>Перевод</button>}
      </div>
    </div>
  )
}

/** The child has said it aloud; the grown-up beside listens and decides */
export function Spoken({ say, ask, onNext }: { say: Say; ask: string; onNext: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="text-center">
      <p className="text-[20px] font-semibold">{ask}</p>
      {open
        ? <><div className="mt-3"><Phrase say={say} big center auto translation="shown" /></div>
            <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={onNext}>Дальше</button></>
        : <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={() => setOpen(true)}>Сказали! Проверить</button>}
    </div>
  )
}

/** Wrong taps wiggle and stay marked; the right one turns green */
export const choiceTone = (state: "right" | "wrong" | null) =>
  state === "right" ? "!border-[#1f8a4c] !bg-[#d9f5e2]" : state === "wrong" ? "kids-shake !border-[#c2503c] opacity-55" : "border-transparent"

export function Who({ girl, onChange, label = "Кто играет?" }: { girl: boolean; onChange: (girl: boolean) => void; label?: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center justify-center gap-2">
      <span className="w-full text-center text-body font-semibold sm:w-auto">{label}</span>
      {[false, true].map((g) => (
        <button key={String(g)} type="button" aria-pressed={girl === g} onClick={() => onChange(g)}
          className={cn("ds-press inline-flex min-h-12 items-center gap-2 rounded-full border-2 px-4 text-body font-semibold", girl === g ? "border-[#8a4b12] bg-[#f6dcb0]" : "border-[#e3cfae] bg-transparent")}>
          <span aria-hidden="true" className="text-[22px]">{g ? "👧" : "👦"}</span>{g ? "Девочка" : "Мальчик"}
        </button>
      ))}
    </div>
  )
}
