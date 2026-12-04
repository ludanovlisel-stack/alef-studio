"use client"

import { useEffect, useState, useSyncExternalStore, useTransition } from "react"
import Link from "next/link"
import { Delete, X } from "lucide-react"
import { cn } from "@/lib/utils"
import type { KidsWord } from "@/lib/kids"
import {
  avatarFor, BLANK, levelFor, spellAnswer, XP,
  type MissionContent, type MissionGap, type MissionLine, type MissionPhrase, type MissionTask, type MissionTurn,
} from "@/lib/missions"
import { saveMissionProgress } from "@/server/actions/missions"
import { chime } from "@/components/kids/sound"

interface Props {
  mission: { id: string; title: string; emoji: string; place: string | null }
  content: MissionContent
  training: MissionTask[]
  challenge: Array<{ he: string; answer: string; options: string[] }>
  /** Points of all finished missions before this one, for the level bar */
  totalXp: number
  bestRecord: number
  preview?: boolean
  backHref?: string
}

const STAGES = ["Комикс", "Тренировка", "Диалог", "Правило дня", "По ролям", "Испытание"] as const

/* ---------- Resume from the stage where the child stopped ---------- */

const resumeKey = (id: string) => `mission-resume:${id}`
const noSubscribe = () => () => {}
function readResume(id: string) {
  try { return localStorage.getItem(resumeKey(id)) } catch { return null }
}
function writeResume(id: string, v: { stage: number; xp: number } | null) {
  try {
    if (v) localStorage.setItem(resumeKey(id), JSON.stringify(v))
    else localStorage.removeItem(resumeKey(id))
  } catch { /* private mode: the mission starts from the beginning */ }
}

export function MissionPlayer({ mission, content, training, challenge, totalXp, bestRecord, preview = false, backHref = "/student/missions" }: Props) {
  const [stage, setStage] = useState(-1) // -1 = cover, 6 = finished
  const [xp, setXp] = useState(0)
  const [record, setRecord] = useState(0)
  const [, startSave] = useTransition()
  const savedRaw = useSyncExternalStore(noSubscribe, () => (preview ? null : readResume(mission.id)), () => null)
  let saved: { stage: number; xp: number } | null = null
  try { saved = savedRaw ? JSON.parse(savedRaw) : null } catch { saved = null }
  if (saved && (saved.stage < 1 || saved.stage > 5)) saved = null

  const gain = (n: number) => setXp((x) => x + n)

  function nextStage(gained = 0) {
    const total = xp + gained
    if (gained) setXp(total)
    const next = stage + 1
    if (!preview && next <= 5) writeResume(mission.id, { stage: next, xp: total })
    setStage(next)
  }

  function finish(score: number) {
    const earned = score * XP.challenge
    const total = xp + earned
    setXp(total)
    setRecord(score)
    setStage(6)
    if (!preview) {
      writeResume(mission.id, null)
      startSave(async () => { await saveMissionProgress(mission.id, total, score) })
    }
  }

  /* ---------- Cover ---------- */
  if (stage === -1) {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-8rem)] max-w-2xl flex-col justify-center px-5 py-10">
        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-sky-700">Миссия · {mission.place ?? "Путешествие по Израилю"}</p>
        <h1 className="mt-2 flex items-center gap-3 text-[34px] font-semibold leading-tight tracking-[-0.03em] text-slate-900">
          <span aria-hidden="true">{mission.emoji}</span>{mission.title}
        </h1>
        {content.scene && <p className="mt-3 text-[17px] text-slate-600">{content.scene}</p>}
        <ol className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {STAGES.map((name, i) => (
            <li key={name} className="rounded-xl bg-white px-3 py-2 text-sm text-slate-700 shadow-sm">
              <span className="me-1.5 font-semibold text-sky-700">{i + 1}</span>{name}
            </li>
          ))}
        </ol>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {saved ? (
            <>
              <button type="button" onClick={() => { setXp(saved!.xp); setStage(saved!.stage) }}
                className="ds-press inline-flex h-12 items-center rounded-xl bg-sky-600 px-6 text-[16px] font-semibold text-white shadow hover:bg-sky-700">
                Продолжить: {STAGES[saved.stage]} ▶
              </button>
              <button type="button" onClick={() => { writeResume(mission.id, null); setStage(0) }} className="text-sm font-medium text-slate-600 underline underline-offset-2">
                Начать сначала
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setStage(0)}
              className="ds-press inline-flex h-12 items-center rounded-xl bg-sky-600 px-6 text-[16px] font-semibold text-white shadow hover:bg-sky-700">
              Начать миссию ▶
            </button>
          )}
          <Link href={backHref} className="text-sm font-medium text-slate-600 underline underline-offset-2">К миссиям</Link>
        </div>

      </div>
    )
  }

  /* ---------- Finished ---------- */
  if (stage === 6) {
    const before = levelFor(totalXp)
    const after = levelFor(totalXp + xp)
    const pct = after.to ? Math.round(((totalXp + xp - after.from) / (after.to - after.from)) * 100) : 100
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-8rem)] max-w-xl flex-col items-center justify-center px-5 py-10 text-center">
        <span className="kids-pop text-[72px] leading-none" aria-hidden="true">{mission.emoji}</span>
        <h2 className="mt-3 text-[28px] font-semibold tracking-[-0.03em] text-slate-900">Миссия выполнена!</h2>
        <p className="mt-1 text-slate-600">Новый значок в коллекции: {mission.emoji} {mission.title}</p>
        <div className="mt-6 grid w-full grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white p-4 shadow-sm"><p className="text-sm text-slate-500">Опыт</p><p className="text-[28px] font-semibold text-sky-700">+{xp} XP</p></div>
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">Испытание</p>
            <p className="text-[28px] font-semibold text-slate-900">{record}</p>
            <p className="text-xs text-slate-500">{record > bestRecord ? "Новый рекорд! 🏆" : `Рекорд: ${Math.max(bestRecord, record)}`}</p>
          </div>
        </div>
        <div className="mt-4 w-full rounded-2xl bg-white p-4 text-start shadow-sm">
          <p className="text-sm font-semibold text-slate-900">
            Уровень {after.level} · {after.name}{after.level > before.level && <span className="ms-2 text-emerald-600">— новый уровень! 🎉</span>}
          </p>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-sky-500" style={{ width: `${pct}%` }} /></div>
          {after.to && <p className="mt-1 text-xs text-slate-500">до следующего уровня {after.to - totalXp - xp} XP</p>}
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {/* A replay replaces the previous challenge points instead of adding to them */}
          <button type="button" onClick={() => { setXp((x) => x - record * XP.challenge); setStage(5) }} className="ds-press inline-flex h-12 items-center rounded-xl bg-slate-900 px-6 font-semibold text-white">⏱ Испытание ещё раз</button>
          <Link href={backHref} className="ds-press inline-flex h-12 items-center rounded-xl bg-white px-6 font-semibold text-slate-900 shadow-sm">К миссиям</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-8rem)] max-w-3xl flex-col px-4 py-4 sm:px-6">
      <div className="flex items-center gap-3">
        <Link href={backHref} aria-label="Выйти из миссии" className="ds-press flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-slate-700 shadow-sm">
          <X className="h-5 w-5" />
        </Link>
        <ol className="flex flex-1 gap-1" aria-label="Этапы миссии">
          {STAGES.map((name, i) => (
            <li key={name} title={name} className={cn("h-2 flex-1 rounded-full", i < stage ? "bg-sky-500" : i === stage ? "bg-sky-300" : "bg-white")} />
          ))}
        </ol>
        <span className="shrink-0 rounded-xl bg-white px-3 py-1.5 text-sm font-semibold text-sky-700 shadow-sm">{xp} XP</span>
      </div>
      <p className="mt-3 text-sm font-semibold uppercase tracking-[0.1em] text-slate-500">{stage + 1}. {STAGES[stage]}</p>

      <div className="flex flex-1 flex-col py-4">
        {stage === 0 && <Comic lines={content.comic} onDone={(g) => nextStage(g)} />}
        {stage === 1 && <Training tasks={training} gain={gain} onDone={() => nextStage()} />}
        {stage === 2 && <Dialog turns={content.dialog} gain={gain} onDone={() => nextStage()} />}
        {stage === 3 && <Rule rule={content.rule} gain={gain} onDone={() => nextStage()} />}
        {stage === 4 && (
          <Roles
            lines={[...content.comic, ...content.dialog.map((t) => ({ speaker: t.speaker, he: t.he, translit: t.translit, ru: t.ru }))]}
            onDone={(g) => nextStage(g)}
          />
        )}
        {stage === 5 && <Challenge items={challenge} best={Math.max(bestRecord, record)} onDone={finish} />}
      </div>
    </div>
  )
}

/* ---------- Shared pieces ---------- */

/** New comic and chat bubbles appear at the bottom: bring them into view */
function scrollToEnd() {
  requestAnimationFrame(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" }))
}

function He({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("font-hebrew text-slate-900", className)} dir="rtl">{children}</span>
}

function Hint({ text, label }: { text: string; label: string }) {
  const [open, setOpen] = useState(false)
  if (!text) return null
  return open
    ? <p className="text-sm text-slate-600">{text}</p>
    : <button type="button" onClick={() => setOpen(true)} className="text-xs font-medium text-sky-700 hover:underline">{label}</button>
}

function NextButton({ onClick, children = "Дальше ▶" }: { onClick: () => void; children?: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="ds-press inline-flex h-12 items-center rounded-xl bg-sky-600 px-6 text-[16px] font-semibold text-white shadow hover:bg-sky-700">
      {children}
    </button>
  )
}

/** First-try answers earn more points than corrected ones */
function useAnswer(gain: (n: number) => void, onRight: () => void, points = XP.first) {
  const [wrong, setWrong] = useState<string[]>([])
  const [right, setRight] = useState<string | null>(null)
  function answer(key: string, ok: boolean) {
    if (right) return
    if (ok) {
      setRight(key)
      chime(true)
      gain(wrong.length ? XP.retry : points)
      setTimeout(onRight, 900)
    } else if (!wrong.includes(key)) {
      setWrong((w) => [...w, key])
      chime(false)
    }
  }
  const tone = (key: string) => right === key ? "border-emerald-500 bg-emerald-50" : wrong.includes(key) ? "kids-shake border-rose-300 bg-rose-50 opacity-60" : "border-slate-200 bg-white hover:border-sky-300"
  return { answer, tone, done: !!right }
}

/* ---------- 1. Comic ---------- */

function Bubble({ line, mine = false }: { line: MissionLine; mine?: boolean }) {
  return (
    <div className={cn("flex items-start gap-3", mine && "flex-row-reverse")}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[24px] shadow-sm" aria-hidden="true">{mine ? "🙋" : avatarFor(line.speaker)}</span>
      <div className={cn("max-w-[85%] rounded-2xl px-4 py-3 shadow-sm", mine ? "rounded-se-md bg-sky-600 text-white" : "rounded-ss-md bg-white")}>
        <p className={cn("text-xs font-semibold", mine ? "text-sky-100" : "text-slate-500")}>{mine ? "Ты" : line.speaker}</p>
        <div className="mt-1 flex items-start gap-2">
          <He className={cn("text-[24px] leading-snug", mine && "text-white")}>{line.he}</He>
        </div>
        {!mine && (
          <div className="mt-1 flex flex-wrap gap-x-3">
            <Hint text={line.translit} label="Как читается" />
            <Hint text={line.ru} label="Перевод" />
          </div>
        )}
      </div>
    </div>
  )
}

function Comic({ lines, onDone }: { lines: MissionLine[]; onDone: (gained: number) => void }) {
  const [shown, setShown] = useState(1)
  return (
    <div className="flex flex-col gap-4">
      {lines.slice(0, shown).map((l, i) => <div key={i} className="kids-pop"><Bubble line={l} /></div>)}
      <div className="mt-2">
        {shown < lines.length
          ? <NextButton onClick={() => { setShown((n) => n + 1); scrollToEnd() }}>Дальше ▶</NextButton>
          : <NextButton onClick={() => onDone(lines.length * XP.line)}>К тренировке ▶</NextButton>}
      </div>
    </div>
  )
}

/* ---------- 2. Training ---------- */

function Training({ tasks, gain, onDone }: { tasks: MissionTask[]; gain: (n: number) => void; onDone: () => void }) {
  const [i, setI] = useState(0)
  const t = tasks[i]
  const next = () => (i < tasks.length - 1 ? setI(i + 1) : onDone())
  if (!t) return <NextButton onClick={onDone}>К диалогу ▶</NextButton>
  return (
    <div className="flex flex-1 flex-col">
      <p className="mb-4 text-sm text-slate-500">Задание {i + 1} из {tasks.length}</p>
      {t.kind === "words" && <WordsCard key={i} words={t.words} onNext={next} />}
      {t.kind === "match" && <Match key={i} pairs={t.pairs} gain={gain} onDone={next} />}
      {t.kind === "pick-he" && <PickHe key={i} word={t.word} options={t.options} gain={gain} onRight={next} />}
      {t.kind === "spell" && <Spell key={i} word={t.word} tiles={t.tiles} gain={gain} onRight={next} />}
      {t.kind === "gap" && <Gap key={i} gap={t.gap} gain={gain} onRight={next} />}
      {t.kind === "phrase" && <Phrase key={i} phrase={t.phrase} gain={gain} onRight={next} />}
    </div>
  )
}

function WordsCard({ words, onNext }: { words: KidsWord[]; onNext: () => void }) {
  return (
    <div>
      <h3 className="text-[22px] font-semibold text-slate-900">Слова миссии</h3>
      <p className="text-sm text-slate-500">Прочитай каждое слово. Подсказка «как читается» — если нужна.</p>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {words.map((w) => (
          <li key={w.he} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2.5 shadow-sm">
            <span className="text-[30px]" aria-hidden="true">{w.emoji}</span>
            <div className="min-w-0 flex-1">
              <He className="text-[24px]">{w.he}</He>
              <p className="text-sm text-slate-600">{w.ru}</p>
              <Hint text={w.translit} label="Как читается" />
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-5"><NextButton onClick={onNext}>Запомнил(а) ▶</NextButton></div>
    </div>
  )
}

function Match({ pairs, gain, onDone }: { pairs: Array<{ he: string; ru: string }>; gain: (n: number) => void; onDone: () => void }) {
  // The Russian column is a fixed rotation of the Hebrew one, so server and browser agree
  const [right] = useState(() => [...pairs.slice(2), ...pairs.slice(0, 2)])
  const [pickedHe, setPickedHe] = useState<string | null>(null)
  const [done, setDone] = useState<string[]>([])
  const [bad, setBad] = useState<string | null>(null)
  function pickRu(ru: string) {
    if (!pickedHe) return
    const pair = pairs.find((p) => p.he === pickedHe)!
    if (pair.ru === ru) {
      const all = [...done, pickedHe]
      setDone(all)
      setPickedHe(null)
      chime(true)
      gain(5)
      if (all.length === pairs.length) setTimeout(onDone, 700)
    } else {
      setBad(ru)
      chime(false)
      setTimeout(() => setBad(null), 600)
    }
  }
  return (
    <div>
      <h3 className="text-[22px] font-semibold text-slate-900">Соедини пары</h3>
      <p className="text-sm text-slate-500">Нажми слово на иврите, потом его перевод.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          {pairs.map((p) => (
            <button key={p.he} type="button" disabled={done.includes(p.he)} onClick={() => setPickedHe(p.he)}
              className={cn("ds-press rounded-xl border-2 px-3 py-3 shadow-sm",
                done.includes(p.he) ? "border-emerald-300 bg-emerald-50 opacity-60" : pickedHe === p.he ? "border-sky-500 bg-sky-50" : "border-slate-200 bg-white")}>
              <He className="text-[22px]">{p.he}</He>
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          {right.map((p) => (
            <button key={p.ru} type="button" disabled={pairs.some((x) => x.ru === p.ru && done.includes(x.he))} onClick={() => pickRu(p.ru)}
              className={cn("ds-press rounded-xl border-2 px-3 py-3 text-[16px] font-medium text-slate-800 shadow-sm",
                pairs.some((x) => x.ru === p.ru && done.includes(x.he)) ? "border-emerald-300 bg-emerald-50 opacity-60" : bad === p.ru ? "kids-shake border-rose-300 bg-rose-50" : "border-slate-200 bg-white")}>
              {p.ru}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function PickHe({ word, options, gain, onRight }: { word: KidsWord; options: KidsWord[]; gain: (n: number) => void; onRight: () => void }) {
  const { answer, tone } = useAnswer(gain, onRight)
  return (
    <div>
      <h3 className="text-[22px] font-semibold text-slate-900">Как это на иврите?</h3>
      <div className="mt-4 flex items-center gap-3">
        <span className="text-[48px]" aria-hidden="true">{word.emoji}</span>
        <p className="text-[22px] font-medium text-slate-800">{word.ru}</p>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        {options.map((o) => (
          <button key={o.he} type="button" onClick={() => answer(o.he, o.he === word.he)} className={cn("ds-press rounded-xl border-2 px-3 py-4 shadow-sm", tone(o.he))}>
            <He className="text-[26px]">{o.he}</He>
          </button>
        ))}
      </div>
    </div>
  )
}

function Spell({ word, tiles, gain, onRight }: { word: KidsWord; tiles: string[]; gain: (n: number) => void; onRight: () => void }) {
  const target = spellAnswer(word)
  const [used, setUsed] = useState<number[]>([])
  const [state, setState] = useState<"build" | "right" | "wrong">("build")
  const [mistakes, setMistakes] = useState(0)
  const built = used.map((i) => tiles[i]).join("")

  function tap(i: number) {
    if (state !== "build" || used.includes(i)) return
    const next = [...used, i]
    setUsed(next)
    if (next.length < target.length) return
    if (next.map((k) => tiles[k]).join("") === target) {
      setState("right")
      chime(true)
      gain(mistakes ? XP.retry : XP.first)
      setTimeout(onRight, 1300)
    } else {
      setState("wrong")
      setMistakes((m) => m + 1)
      chime(false)
      setTimeout(() => { setUsed([]); setState("build") }, 900)
    }
  }

  return (
    <div>
      <h3 className="text-[22px] font-semibold text-slate-900">Собери слово из букв</h3>
      <div className="mt-3 flex items-center gap-3">
        <span className="text-[44px]" aria-hidden="true">{word.emoji}</span>
        <p className="text-[20px] font-medium text-slate-800">{word.ru}</p>
      </div>
      <div dir="rtl" className={cn("mt-5 flex min-h-[72px] items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-3",
        state === "right" ? "border-emerald-400 bg-emerald-50" : state === "wrong" ? "kids-shake border-rose-300 bg-rose-50" : "border-slate-300 bg-white")}>
        {Array.from({ length: target.length }, (_, k) => (
          <span key={k} className="flex h-12 w-10 items-center justify-center border-b-2 border-slate-300">
            <He className="text-[30px] font-semibold">{built[k] ?? ""}</He>
          </span>
        ))}
      </div>
      {state === "right" && <p className="mt-2 text-center"><He className="text-[24px]">{word.he}</He></p>}
      <div dir="rtl" className="mt-5 flex flex-wrap justify-center gap-2">
        {tiles.map((l, i) => (
          <button key={i} type="button" onClick={() => tap(i)} disabled={used.includes(i)}
            className={cn("ds-press h-14 w-14 rounded-xl bg-white shadow-sm", used.includes(i) && "opacity-25")}>
            <He className="text-[30px] font-semibold">{l}</He>
          </button>
        ))}
        <button type="button" onClick={() => setUsed((u) => u.slice(0, -1))} aria-label="Стереть букву" className="ds-press flex h-14 w-14 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
          <Delete className="h-5 w-5" />
        </button>
      </div>
    </div>
  )
}

function Gap({ gap, gain, onRight }: { gap: MissionGap; gain: (n: number) => void; onRight: () => void }) {
  const { answer, tone, done } = useAnswer(gain, onRight)
  const [before, after] = gap.he.split(BLANK)
  return (
    <div>
      <h3 className="text-[22px] font-semibold text-slate-900">Вставь пропущенное слово</h3>
      <p className="mt-4 rounded-2xl bg-white px-4 py-4 text-center shadow-sm" dir="rtl">
        <He className="text-[28px] leading-relaxed">
          {before}
          <span className={cn("mx-1 inline-block min-w-[80px] rounded-lg border-b-4 px-2", done ? "border-emerald-500 text-emerald-700" : "border-sky-400")}>{done ? gap.answer : " "}</span>
          {after}
        </He>
      </p>
      <p className="mt-2 text-center text-sm text-slate-600">{gap.ru}</p>
      <div className="mt-5 grid grid-cols-3 gap-3">
        {gap.options.map((o) => (
          <button key={o} type="button" onClick={() => answer(o, o === gap.answer)} className={cn("ds-press rounded-xl border-2 px-2 py-3 shadow-sm", tone(o))}>
            <He className="text-[24px]">{o}</He>
          </button>
        ))}
      </div>
    </div>
  )
}

/** Cards dealt in a fixed order that is never already right */
function deal(tokens: string[]) {
  const cards = tokens.map((text, id) => ({ id, text }))
  if (cards.length < 2) return cards
  const shift = Math.ceil(cards.length / 2)
  const dealt = [...cards.slice(shift), ...cards.slice(0, shift)]
  return dealt.every((c, i) => c.id === i) ? [...cards].reverse() : dealt
}

function Phrase({ phrase, gain, onRight }: { phrase: MissionPhrase; gain: (n: number) => void; onRight: () => void }) {
  const tokens = phrase.he.split(/\s+/)
  const [cards] = useState(() => deal(tokens))
  const [placed, setPlaced] = useState<number[]>([])
  const [state, setState] = useState<"build" | "right" | "wrong">("build")
  const [mistakes, setMistakes] = useState(0)
  function place(id: number) {
    if (state !== "build" || placed.includes(id)) return
    const next = [...placed, id]
    setPlaced(next)
    if (next.length < cards.length) return
    if (next.map((i) => cards.find((c) => c.id === i)!.text).join(" ") === tokens.join(" ")) {
      setState("right")
      chime(true)
      gain(mistakes ? XP.retry : XP.first)
      setTimeout(onRight, 1500)
    } else {
      setState("wrong")
      setMistakes((m) => m + 1)
      chime(false)
      setTimeout(() => { setPlaced([]); setState("build") }, 900)
    }
  }
  return (
    <div>
      <h3 className="text-[22px] font-semibold text-slate-900">Переведи на иврит</h3>
      <p className="mt-2 text-[20px] text-slate-800">«{phrase.ru}»</p>
      <div dir="rtl" className={cn("mt-4 flex min-h-[72px] flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-3 py-2",
        state === "right" ? "border-emerald-400 bg-emerald-50" : state === "wrong" ? "kids-shake border-rose-300 bg-rose-50" : "border-slate-300 bg-white")}>
        {placed.length === 0 && <span className="text-sm text-slate-400" dir="ltr">Нажимай слова по порядку — справа налево</span>}
        {placed.map((id) => <span key={id} className="rounded-lg bg-white px-3 py-1.5 shadow-sm"><He className="text-[24px]">{cards.find((c) => c.id === id)!.text}</He></span>)}
      </div>
      {state === "right" && <div className="mt-2 text-center"><Hint text={phrase.translit} label="Как читается" /></div>}
      <div dir="rtl" className="mt-5 flex flex-wrap justify-center gap-2">
        {cards.map((c) => (
          <button key={c.id} type="button" onClick={() => place(c.id)} disabled={placed.includes(c.id)}
            className={cn("ds-press rounded-xl bg-white px-4 py-2.5 shadow-sm", placed.includes(c.id) && "opacity-25")}>
            <He className="text-[26px]">{c.text}</He>
          </button>
        ))}
      </div>
      {placed.length > 0 && state === "build" && (
        <button type="button" onClick={() => setPlaced([])} className="mt-4 text-sm font-medium text-slate-500 underline underline-offset-2">Начать заново</button>
      )}
    </div>
  )
}

/* ---------- 3. Dialog ---------- */

function Dialog({ turns, gain, onDone }: { turns: MissionTurn[]; gain: (n: number) => void; onDone: () => void }) {
  const [i, setI] = useState(0)
  const [history, setHistory] = useState<Array<{ line: MissionLine; mine: boolean }>>([])
  const [wrong, setWrong] = useState<string[]>([])
  const turn = turns[i]

  if (!turn) {
    return (
      <div className="flex flex-col gap-3">
        {history.map((h, k) => <Bubble key={k} line={h.line} mine={h.mine} />)}
        <div className="mt-2"><NextButton onClick={onDone}>К правилу дня ▶</NextButton></div>
      </div>
    )
  }

  function reply(r: MissionTurn["replies"][number]) {
    if (!r.correct) {
      if (!wrong.includes(r.he)) { setWrong((w) => [...w, r.he]); chime(false) }
      return
    }
    chime(true)
    gain(wrong.length ? XP.retry : XP.dialog)
    setHistory((h) => [...h, { line: turn, mine: false }, { line: { speaker: "Ты", he: r.he, translit: "", ru: r.ru }, mine: true }])
    setWrong([])
    setI(i + 1)
    scrollToEnd()
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-slate-500">Ответь собеседнику — выбери подходящую реплику.</p>
      {history.map((h, k) => <Bubble key={k} line={h.line} mine={h.mine} />)}
      <div className="kids-pop"><Bubble line={turn} /></div>
      <div className="mt-2 flex flex-col gap-2 ps-14">
        {turn.replies.map((r) => (
          <div key={r.he}
            className={cn("rounded-xl border-2 shadow-sm",
              wrong.includes(r.he) ? "kids-shake border-rose-300 bg-rose-50 opacity-60" : "border-slate-200 bg-white hover:border-sky-300")}>
            <button type="button" onClick={() => reply(r)} className="ds-press block w-full px-4 pt-3 pb-1 text-start">
              <He className="block text-[22px]">{r.he}</He>
            </button>
            <div className="px-4 pb-2"><Hint text={r.ru} label="Перевод" /></div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------- 4. Rule of the day ---------- */

function Rule({ rule, gain, onDone }: { rule: MissionContent["rule"]; gain: (n: number) => void; onDone: () => void }) {
  const [i, setI] = useState(-1)
  if (i === -1) {
    return (
      <div>
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-amber-600">Правило дня</p>
          <h3 className="mt-1 text-[24px] font-semibold text-slate-900">{rule.title}</h3>
          <p className="mt-2 text-[16px] leading-relaxed text-slate-700">{rule.explanation}</p>
          <ul className="mt-4 space-y-2">
            {rule.examples.map((e) => (
              <li key={e.he} className="flex items-center gap-3 rounded-xl bg-amber-50 px-3 py-2">
                <He className="text-[22px]">{e.he}</He>
                <span className="text-sm text-slate-600">— {e.ru}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-5"><NextButton onClick={() => (rule.tasks.length ? setI(0) : onDone())}>{rule.tasks.length ? `Проверить себя · ${rule.tasks.length} заданий ▶` : "Дальше ▶"}</NextButton></div>
      </div>
    )
  }
  const task = rule.tasks[i]
  return <RuleTask key={i} task={task} index={i} total={rule.tasks.length} gain={gain} onRight={() => (i < rule.tasks.length - 1 ? setI(i + 1) : onDone())} />
}

function RuleTask({ task, index, total, gain, onRight }: { task: MissionContent["rule"]["tasks"][number]; index: number; total: number; gain: (n: number) => void; onRight: () => void }) {
  const { answer, tone } = useAnswer(gain, onRight)
  return (
    <div>
      <p className="text-sm text-slate-500">Задание {index + 1} из {total}</p>
      <h3 className="mt-2 text-[22px] font-semibold text-slate-900"><span dir="auto">{task.question}</span></h3>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {task.options.map((o) => (
          <button key={o} type="button" onClick={() => answer(o, o === task.answer)} className={cn("ds-press rounded-xl border-2 px-3 py-3 text-[20px] shadow-sm", tone(o))}>
            <span dir="auto" className="font-hebrew">{o}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/* ---------- 5. Reading by roles ---------- */

function Roles({ lines, onDone }: { lines: MissionLine[]; onDone: (gained: number) => void }) {
  const [i, setI] = useState(0)
  const line = lines[i]
  if (!line) return <NextButton onClick={() => onDone(lines.length * XP.line)}>К испытанию ▶</NextButton>
  return (
    <div>
      <p className="text-sm text-slate-500">Прочитай вслух реплику за персонажа — преподаватель подскажет, если нужно. {i + 1} из {lines.length}</p>
      <div className="mt-4 rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="text-[34px]" aria-hidden="true">{avatarFor(line.speaker)}</span>
          <p className="font-semibold text-slate-700">Ты — {line.speaker}</p>
        </div>
        <p className="mt-3"><He className="text-[30px] leading-relaxed">{line.he}</He></p>
        <div className="mt-2 flex flex-wrap gap-x-4">
          <Hint text={line.translit} label="Как читается" />
          <Hint text={line.ru} label="Перевод" />
        </div>
      </div>
      <div className="mt-5"><NextButton onClick={() => { chime(true); setI(i + 1) }}>Прочитал(а) ✓</NextButton></div>
    </div>
  )
}

/* ---------- 6. Timed challenge ---------- */

const SECONDS = 60

function Challenge({ items, best, onDone }: { items: Array<{ he: string; answer: string; options: string[] }>; best: number; onDone: (score: number) => void }) {
  // The end is a wall-clock moment, so a throttled background tab can not stretch the minute
  const [endAt, setEndAt] = useState<number | null>(null)
  const [now, setNow] = useState(0)
  const running = endAt !== null
  const left = endAt ? Math.max(0, Math.ceil((endAt - now) / 1000)) : SECONDS
  const [i, setI] = useState(0)
  const [score, setScore] = useState(0)
  const [flash, setFlash] = useState<"ok" | "bad" | null>(null)

  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [running])

  useEffect(() => {
    if (running && left <= 0) {
      const done = setTimeout(() => onDone(score), 0)
      return () => clearTimeout(done)
    }
  }, [running, left, score, onDone])

  if (!running) {
    return (
      <div className="flex flex-col items-center py-8 text-center">
        <span className="text-[56px]" aria-hidden="true">⏱</span>
        <h3 className="mt-2 text-[26px] font-semibold text-slate-900">{SECONDS} секунд: сколько успеешь?</h3>
        <p className="mt-1 text-slate-600">Слово или фраза на иврите — выбери перевод. Каждый верный ответ: +{XP.challenge} XP.</p>
        {best > 0 && <p className="mt-2 font-semibold text-amber-600">Твой рекорд: {best} 🏆</p>}
        <div className="mt-6"><NextButton onClick={() => { const t = Date.now(); setNow(t); setEndAt(t + SECONDS * 1000) }}>Старт!</NextButton></div>
      </div>
    )
  }

  const q = items[i % items.length]
  function pick(o: string) {
    const ok = o === q.answer
    if (ok) setScore((s) => s + 1)
    setFlash(ok ? "ok" : "bad")
    chime(ok)
    setTimeout(() => setFlash(null), 250)
    setI((n) => n + 1)
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <span className={cn("rounded-xl px-3 py-1.5 text-[20px] font-semibold tabular-nums", left <= 10 ? "bg-rose-100 text-rose-700" : "bg-white text-slate-900 shadow-sm")}>⏱ {Math.max(0, left)}</span>
        <span className="rounded-xl bg-white px-3 py-1.5 text-[20px] font-semibold text-sky-700 shadow-sm">✓ {score}</span>
      </div>
      <div className={cn("mt-5 rounded-2xl px-4 py-6 text-center shadow-sm transition-colors", flash === "ok" ? "bg-emerald-50" : flash === "bad" ? "bg-rose-50" : "bg-white")}>
        <He className="text-[34px] leading-snug">{q.he}</He>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {q.options.map((o) => (
          <button key={o} type="button" onClick={() => pick(o)} className="ds-press rounded-xl border-2 border-slate-200 bg-white px-3 py-4 text-[17px] font-medium text-slate-800 shadow-sm hover:border-sky-300">
            {o}
          </button>
        ))}
      </div>
    </div>
  )
}
