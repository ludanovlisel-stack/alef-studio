"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, Check, Eye, Minus, Plus, RotateCcw, Snail, Volume2, VolumeX, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { compareSpoken, SPOKEN_PASS } from "@/lib/speech-check"
import { forWho, lineVoice, ruFor, talkAudioKey, type Talk, type TalkScene, type TalkVoice } from "@/lib/talk"
import { useVoiceInput } from "@/components/exercise/useVoiceInput"
import VoiceButton from "@/components/exercise/VoiceButton"
import { completeLessonAttempt } from "@/server/actions/lessons"
import { keepLessonWord } from "@/server/actions/own-words"
import { sendTalkAnswer } from "@/server/actions/talk"

export interface TalkCard { id: string; he: string; ru: string; kept: boolean }

interface Props {
  lesson: { id: string; titleRu: string; titleHe?: string }
  talk: Talk
  words: TalkCard[]
  /** student: at home, with the microphone; show: the teacher's shared screen; preview: the teacher looks at it */
  mode: "student" | "show" | "preview"
  attemptId?: string
}

type StepKey = "words" | "repeat" | "how" | "ask" | "scene" | "home"
const STEP_LABEL: Record<StepKey, string> = {
  words: "Слова", repeat: "Повторяю", how: "Как сказать", ask: "Отвечаю", scene: "Сценка", home: "Своими словами",
}

// Big text first: the smallest size is already larger than in other lessons
const HE_SIZE = ["clamp(30px, 8vw, 42px)", "clamp(36px, 10vw, 58px)", "clamp(44px, 12.5vw, 80px)"]
const RU_SIZE = ["20px", "24px", "31px"]
const STORE = { size: "lx-talk-size", woman: "lx-talk-woman", auto: "lx-talk-auto" }

const primary = "ds-press lx-btn-sand inline-flex min-h-14 items-center justify-center gap-2.5 rounded-full px-7 text-lg font-semibold disabled:opacity-45"
const ghost = "ds-press lx-btn-ghost inline-flex min-h-14 items-center justify-center gap-2.5 rounded-full px-6 text-lg font-medium disabled:opacity-45"
const small = "ds-press inline-flex h-12 min-w-12 items-center justify-center gap-2 rounded-full px-3.5 text-base font-medium disabled:opacity-40"

function read(key: string) {
  try { return window.localStorage.getItem(key) } catch { return null }
}
function keep(key: string, value: string) {
  try { window.localStorage.setItem(key, value) } catch { /* storage off */ }
}

/**
 * A conversation lesson: one thing on the screen, large, and every phrase can be heard, slowly too.
 * The lesson can be done by ear: the sound starts by itself, and reading is never required.
 */
export function TalkLesson({ lesson, talk, words, mode, attemptId }: Props) {
  const steps: StepKey[] = [
    ...(words.length ? (["words"] as const) : []),
    ...(talk.phrases.length ? (["repeat"] as const) : []),
    ...(talk.grammar.title || talk.grammar.examples.length ? (["how"] as const) : []),
    ...(talk.questions.length ? (["ask"] as const) : []),
    ...(talk.scenes.length ? (["scene"] as const) : []),
    ...(talk.home.length ? (["home"] as const) : []),
  ]
  const [step, setStep] = useState<StepKey>(steps[0] ?? "repeat")
  const [idx, setIdx] = useState(0)
  const [seen, setSeen] = useState<StepKey[]>([])
  const [finished, setFinished] = useState(false)
  const [size, setSize] = useState(1)
  const [woman, setWoman] = useState(true)
  const [auto, setAuto] = useState(true)
  const [playing, setPlaying] = useState<string | null>(null)
  const audio = useRef<HTMLAudioElement | null>(null)
  const canvas = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLElement>(null)
  const nav = useRef<HTMLElement>(null)

  useEffect(() => {
    // The settings of this device, read once on open
    const s = Number(read(STORE.size) ?? NaN)
    /* eslint-disable react-hooks/set-state-in-effect */
    if (Number.isInteger(s) && s >= 0 && s < HE_SIZE.length) setSize(s)
    if (read(STORE.woman) === "0") setWoman(false)
    if (read(STORE.auto) === "0") setAuto(false)
    /* eslint-enable react-hooks/set-state-in-effect */
    return () => audio.current?.pause()
  }, [])

  const has = (text: string, voice: TalkVoice = "nova") => !!talk.audio[talkAudioKey(text, voice)]

  function stop() {
    audio.current?.pause()
    setPlaying(null)
  }

  function play(text: string, opts: { voice?: TalkVoice; slow?: boolean } = {}) {
    const key = talkAudioKey(text, opts.voice)
    const url = talk.audio[key]
    stop()
    if (!url) return
    const a = new Audio(url)
    a.playbackRate = opts.slow ? 0.65 : 1
    a.onended = () => setPlaying(null)
    a.onerror = () => { setPlaying(null); toast.error("Звук не загрузился. Проверьте интернет") }
    audio.current = a
    setPlaying(key)
    // A browser that does not let sound start by itself: the big button is there
    void a.play().catch(() => setPlaying(null))
  }

  const count: Record<StepKey, number> = {
    words: words.length, repeat: talk.phrases.length, how: 1, ask: talk.questions.length, scene: talk.scenes.length, home: talk.home.length,
  }
  /** What is heard first on a card */
  function firstPhrase(s: StepKey, i: number, w = woman) {
    if (s === "words") return words[i]?.he
    const p = s === "repeat" ? talk.phrases[i] : s === "ask" ? talk.questions[i] : s === "home" ? talk.home[i] : null
    return p ? forWho(p.he, p.heF, w) : undefined
  }

  function open(s: StepKey, i: number) {
    stop()
    setFinished(false)
    if (s !== step) setSeen((x) => [...new Set([...x, step])])
    setStep(s); setIdx(i)
    canvas.current?.scrollTo({ top: 0 })
    requestAnimationFrame(() => {
      // On the phone the whole page scrolls: a new card starts from its top
      if (root.current && root.current.getBoundingClientRect().top < 0) root.current.scrollIntoView({ block: "start" })
      const on = nav.current?.querySelector<HTMLElement>("[aria-current]")
      if (on && nav.current) nav.current.scrollTo({ left: on.offsetLeft - (nav.current.clientWidth - on.offsetWidth) / 2 })
    })
    const text = firstPhrase(s, i)
    if (auto && text) play(text)
  }

  async function next() {
    if (idx + 1 < count[step]) return open(step, idx + 1)
    const after = steps[steps.indexOf(step) + 1]
    if (after) return open(after, 0)
    stop()
    if (mode === "student" && attemptId) {
      const res = await completeLessonAttempt(attemptId).catch(() => ({ success: false }))
      if (!res.success) return void toast.error("Не удалось сохранить результат. Проверьте интернет")
    }
    setSeen(steps)
    setFinished(true)
  }

  function back() {
    if (idx > 0) return open(step, idx - 1)
    const before = steps[steps.indexOf(step) - 1]
    if (before) open(before, count[before] - 1)
  }

  const he = { fontSize: HE_SIZE[size], lineHeight: 1.45 }
  const ru = { fontSize: RU_SIZE[size], lineHeight: 1.4 }
  const last = step === steps.at(-1) && idx + 1 >= count[step]
  const first = step === steps[0] && idx === 0

  /** «Послушать» and «Медленно» for one phrase */
  const listen = (text: string, voice: TalkVoice = "nova", quiet = false) => has(text, voice) ? (
    <div className="flex flex-wrap justify-center gap-3">
      <button type="button" onClick={() => play(text, { voice })} className={quiet ? ghost : primary}><Volume2 className={cn("h-6 w-6", playing === talkAudioKey(text, voice) && "motion-safe:animate-pulse")} aria-hidden="true" /> Послушать</button>
      <button type="button" onClick={() => play(text, { voice, slow: true })} className={ghost}><Snail className="h-6 w-6" aria-hidden="true" /> Медленно</button>
    </div>
  ) : <p className="text-base text-lx-muted">Эта фраза ещё не озвучена</p>

  const hebrew = (text: string) => <p className="text-center text-lx-text" style={he}><bdi className="hebrew-text" lang="he">{text}</bdi></p>
  const russian = (text: string, muted = true) => text ? <p className={cn("text-center", muted ? "text-lx-cream/85" : "text-lx-text")} style={ru}>{ruFor(text, woman)}</p> : null

  const q = step === "ask" ? talk.questions[idx] : step === "home" ? talk.home[idx] : null
  const phrase = firstPhrase(step, idx)

  return (
    <section aria-label={lesson.titleRu} ref={root} className={cn("flex flex-col", mode === "show" ? "h-dvh overflow-hidden bg-[rgb(var(--lx-tint-deep,6_40_44))]" : "lx-glass lx-rim min-h-[70vh] scroll-mt-4 !overflow-clip !bg-[rgb(var(--lx-tint-deep,6_40_44)/0.97)] lg:h-[calc(100dvh-7.5rem)]")}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-lx-cream/10 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {mode === "student" && <Link href="/student/lessons" aria-label="К урокам" className={cn(small, "lx-btn-ghost shrink-0 px-0")}><ArrowLeft className="h-5 w-5" /></Link>}
          <div className="min-w-0">
            <h1 className="text-h3 leading-tight text-lx-text">{lesson.titleRu}</h1>
            {mode === "preview" && <p className="text-small text-lx-muted">Предпросмотр: результаты не сохраняются</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" className={cn(small, "lx-btn-ghost")} onClick={() => { const w = !woman; setWoman(w); keep(STORE.woman, w ? "1" : "0"); stop() }}>
            {woman ? "Я женщина" : "Я мужчина"}
          </button>
          <button type="button" className={cn(small, "lx-btn-ghost")} aria-pressed={auto} aria-label="Включать звук сразу" title={auto ? "Звук включается сразу" : "Звук только по кнопке"}
            onClick={() => { setAuto(!auto); keep(STORE.auto, auto ? "0" : "1"); if (auto) stop() }}>
            {auto ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </button>
          <button type="button" className={cn(small, "lx-btn-ghost")} aria-label="Текст мельче" title="Мельче" disabled={size === 0} onClick={() => { setSize(size - 1); keep(STORE.size, String(size - 1)) }}><Minus className="h-5 w-5" /></button>
          <button type="button" className={cn(small, "lx-btn-ghost")} aria-label="Текст крупнее" title="Крупнее" disabled={size === HE_SIZE.length - 1} onClick={() => { setSize(size + 1); keep(STORE.size, String(size + 1)) }}><Plus className="h-5 w-5" /></button>
          {mode === "show" && <button type="button" className={cn(small, "lx-btn-ghost")} aria-label="Закрыть вкладку" title="Закрыть вкладку" onClick={() => window.close()}><X className="h-5 w-5" /></button>}
        </div>
      </header>

      <nav ref={nav} aria-label="Части урока" className="relative flex gap-2 overflow-x-auto border-b border-lx-cream/10 px-4 py-2 scrollbar-thin sm:px-6">
        {steps.map((s) => {
          const active = s === step && !finished
          return (
            <button key={s} type="button" onClick={() => open(s, 0)} aria-current={active ? "step" : undefined} className={cn(small, "shrink-0 px-5", active ? "lx-btn-sand font-semibold" : "lx-btn-ghost")}>
              {seen.includes(s) && !active && <Check className="h-4 w-4" aria-label="пройдено" />}{STEP_LABEL[s]}
            </button>
          )
        })}
      </nav>

      <div ref={canvas} className="min-h-0 flex-1 overflow-y-auto px-4 py-6 scrollbar-thin sm:px-8">
        <div className="mx-auto flex min-h-full max-w-4xl flex-col items-center justify-center gap-6">
          {finished ? (
            <>
              <p className="font-display text-center text-h1 text-lx-text">Вы сегодня говорили на иврите!</p>
              {russian(talk.goal)}
              {mode === "student"
                ? <Link href="/student/lessons" className={primary}>Вернуться к урокам</Link>
                : <button type="button" className={primary} onClick={() => { setSeen([]); open(steps[0], 0) }}><RotateCcw className="h-5 w-5" aria-hidden="true" /> Пройти ещё раз</button>}
            </>
          ) : step === "how" ? (
            <>
              <h2 className="text-center text-h2 text-lx-text">{talk.grammar.title}</h2>
              {russian(talk.grammar.text)}
              <ul className="w-full space-y-3">
                {talk.grammar.examples.map((e, i) => {
                  const text = forWho(e.he, e.heF, woman)
                  return (
                    <li key={i} className="flex flex-col items-center gap-3 rounded-3xl border border-lx-cream/14 bg-lx-deep/40 px-4 py-5">
                      {hebrew(text)}{russian(e.ru)}{listen(text, "nova", true)}
                    </li>
                  )
                })}
              </ul>
            </>
          ) : step === "scene" ? (
            <Scene key={idx} scene={talk.scenes[idx]} title={`Сценка ${idx + 1}`} auto={auto} mic={mode === "student"} play={play} stop={stop} listen={listen} hebrew={hebrew} russian={russian} />
          ) : q && phrase ? (
            <>
              {hebrew(phrase)}
              {russian(q.ru)}
              {listen(phrase)}
              {q.hint && <p className="rounded-3xl border border-lx-sand/35 bg-lx-deep/40 px-6 py-4 text-center text-lx-text" style={ru}>{q.hint}</p>}
              {mode === "student" && (
                <VoiceTry key={`${step}${idx}`} size={ru}
                  onHeard={step === "home" && attemptId ? (text) => { void sendTalkAnswer(attemptId, q.he, text).then((r) => { if (r.success) toast.success("Ответ записан, преподаватель его увидит"); else toast.error("Ответ не сохранился. Попробуйте ещё раз") }).catch(() => toast.error("Ответ не сохранился. Попробуйте ещё раз")) } : undefined} />
              )}
              {q.answer && <Reveal key={`a${step}${idx}`} label="Пример ответа" onOpen={() => { const t = forWho(q.answer, q.answerF, woman); if (auto) play(t) }}>
                {hebrew(forWho(q.answer, q.answerF, woman))}{russian(q.answerRu)}{listen(forWho(q.answer, q.answerF, woman), "nova", true)}
              </Reveal>}
            </>
          ) : phrase ? (
            <>
              {hebrew(phrase)}
              {russian(step === "words" ? words[idx].ru : talk.phrases[idx].ru)}
              {listen(phrase)}
              {step === "repeat" && mode === "student" && <VoiceTry key={idx} phrase={phrase} size={ru} />}
              {step === "words" && mode === "student" && <KeepWord key={words[idx].id} word={words[idx]} />}
            </>
          ) : <p className="text-lead text-lx-cream">В этом уроке пока нет текста</p>}
        </div>
      </div>

      {!finished && (
        <footer className={cn("flex flex-wrap items-center justify-between gap-3 border-t border-lx-cream/10 px-4 py-3 sm:px-6", mode !== "show" && "sticky bottom-[calc(var(--lx-bar)+8px)] z-10 bg-[rgb(var(--lx-tint-deep,6_40_44))] lg:static lg:bg-transparent")}>
          <button type="button" onClick={back} disabled={first} className={ghost}><ArrowLeft className="h-5 w-5" aria-hidden="true" /> Назад</button>
          <p className="order-last w-full text-center text-base tabular-nums text-lx-cream sm:order-none sm:w-auto" aria-live="polite">{STEP_LABEL[step]}{count[step] > 1 ? `: ${idx + 1} из ${count[step]}` : ""}</p>
          <button type="button" onClick={next} className={step === "scene" ? ghost : primary}>{last ? "Закончить" : "Дальше"} {last ? <Check className="h-5 w-5" aria-hidden="true" /> : <ArrowRight className="h-5 w-5" aria-hidden="true" />}</button>
        </footer>
      )}
    </section>
  )
}

function Reveal({ label, onOpen, children }: { label: string; onOpen: () => void; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  if (!open) return <button type="button" className={ghost} onClick={() => { setOpen(true); onOpen() }}><Eye className="h-5 w-5" aria-hidden="true" /> {label}</button>
  return <div className="flex w-full flex-col items-center gap-4 rounded-3xl border border-lx-cream/14 bg-lx-deep/40 px-4 py-5"><p className="text-base text-lx-muted">{label}</p>{children}</div>
}

/** Say it aloud: with a phrase, how many of its words were heard; without one, only what was heard */
function VoiceTry({ phrase, size, onHeard }: { phrase?: string; size: React.CSSProperties; onHeard?: (text: string) => void }) {
  const [heard, setHeard] = useState<string | null>(null)
  const voice = useVoiceInput((t) => { setHeard(t); onHeard?.(t) })
  const result = phrase && heard ? compareSpoken(phrase, heard) : null
  const answer = useRef<HTMLParagraphElement>(null)
  // On the phone the answer would open under the buttons of the lesson
  useEffect(() => { if (heard) answer.current?.scrollIntoView({ block: "center" }) }, [heard])
  return (
    <div className="flex flex-col items-center gap-3" aria-live="polite">
      <VoiceButton voice={voice} again={!!heard} />
      {voice.error && <p className="max-w-xl text-center text-lg text-lx-cream">{voice.error}</p>}
      {heard && (
        <p ref={answer} className="text-center text-lx-text" style={size}>
          {result ? (result.score >= SPOKEN_PASS ? "Отлично, всё понятно! " : `Слышно слов: ${result.right} из ${result.total}. `) : null}
          <span className="text-lx-cream/85">Я услышала: </span><bdi className="hebrew-text" lang="he">{heard}</bdi>
        </p>
      )}
    </div>
  )
}

function KeepWord({ word }: { word: TalkCard }) {
  const [kept, setKept] = useState(word.kept)
  const [busy, setBusy] = useState(false)
  if (kept) return <p className="inline-flex items-center gap-2 text-base text-lx-sand"><BookmarkCheck className="h-5 w-5" aria-hidden="true" /> Уже в ваших карточках</p>
  return (
    <button type="button" className={ghost} disabled={busy} onClick={async () => {
      setBusy(true)
      const res = await keepLessonWord(word.id).catch(() => ({ success: false, error: undefined }))
      setBusy(false)
      if (res.success) setKept(true)
      else toast.error(res.error ?? "Не получилось сохранить")
    }}><Bookmark className="h-5 w-5" aria-hidden="true" /> В карточки</button>
  )
}

interface SceneProps {
  scene: TalkScene
  title: string
  auto: boolean
  mic: boolean
  play: (text: string, o?: { voice?: TalkVoice }) => void
  stop: () => void
  listen: (text: string, voice?: TalkVoice, quiet?: boolean) => React.ReactNode
  hebrew: (text: string) => React.ReactNode
  russian: (text: string, muted?: boolean) => React.ReactNode
}

/** A scene by roles: the partner's lines are heard, at the student's own line they speak; the words are a click away */
function Scene({ scene, title, auto, mic, play, stop, listen, hebrew, russian }: SceneProps) {
  const [role, setRole] = useState<"a" | "b" | null>(null)
  const [at, setAt] = useState(0)
  const [shown, setShown] = useState(false)
  const line = scene.lines[at]

  function go(i: number, r = role) {
    stop()
    setShown(false)
    setAt(i)
    const l = scene.lines[i]
    if (l && l.role !== r && auto) play(l.he, { voice: lineVoice(l.role) })
  }

  if (!role) return (
    <>
      <h2 className="text-center text-h2 text-lx-text">{scene.title || title}</h2>
      {russian(scene.place)}
      <p className="text-lead text-lx-cream">Кем вы будете?</p>
      <div className="flex flex-wrap justify-center gap-3">
        {(["a", "b"] as const).map((r) => <button key={r} type="button" className={primary} onClick={() => { setRole(r); go(0, r) }}>{r === "a" ? scene.roleA : scene.roleB}</button>)}
      </div>
    </>
  )

  if (!line) return (
    <>
      <h2 className="text-center text-h2 text-lx-text">Сценка сыграна!</h2>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" className={primary} onClick={() => { const r = role === "a" ? "b" : "a"; setRole(r); go(0, r) }}>Поменяться ролями</button>
        <button type="button" className={ghost} onClick={() => go(0)}><RotateCcw className="h-5 w-5" aria-hidden="true" /> Ещё раз</button>
      </div>
    </>
  )

  const mine = line.role === role
  return (
    <>
      <p className="text-center text-lead text-lx-sand">{mine ? "Ваша реплика" : line.role === "a" ? scene.roleA : scene.roleB} <span className="text-lx-muted">· {at + 1} из {scene.lines.length}</span></p>
      {mine ? (
        <>
          {russian(line.ru, false)}
          {mic && <VoiceTry key={at} phrase={line.he} size={{ fontSize: "22px" }} />}
          {shown ? <>{hebrew(line.he)}{listen(line.he, lineVoice(line.role), true)}</>
            : <button type="button" className={ghost} onClick={() => { setShown(true); if (auto) play(line.he, { voice: lineVoice(line.role) }) }}><Eye className="h-5 w-5" aria-hidden="true" /> Подсказать</button>}
        </>
      ) : <>{hebrew(line.he)}{russian(line.ru)}{listen(line.he, lineVoice(line.role), true)}</>}
      <div className="flex flex-wrap justify-center gap-3">
        {at > 0 && <button type="button" className={ghost} onClick={() => go(at - 1)}>Предыдущая реплика</button>}
        <button type="button" className={primary} onClick={() => go(at + 1)}>{at + 1 < scene.lines.length ? "Следующая реплика" : "Готово"}</button>
      </div>
    </>
  )
}
