"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, ArrowRight, Bookmark, Clock, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { BLANK, TYPE_INSTRUCTION_HE, TYPE_LABEL } from "@/lib/yael"
import { YaelPassage } from "@/components/yael/YaelPassage"
import type { YaelPublicContent } from "@/server/services/yael"
import { saveYaelProgress, submitYaelAttempt } from "@/server/actions/yael"

interface Props {
  title: string
  content: YaelPublicContent
  /** State of this unfinished exam saved on the server, if the student already started it */
  saved: Saved | null
}

type Phase = { kind: "intro" } | { kind: "section"; index: number } | { kind: "between"; index: number } | { kind: "essay" }

export interface Saved {
  phase: Phase
  endAt: number | null
  timed: boolean
  answers: Record<string, number>
  essay: string
  /** Questions marked «תזכורת» to come back to, as on YAELNET */
  marked?: string[]
}

const OPTION_MARKS = ["(1)", "(2)", "(3)", "(4)"]

function Timer({ left }: { left: number | null }) {
  if (left === null) return null
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums",
      left <= 120 ? "border border-[rgba(216,148,137,0.6)] bg-[rgba(216,148,137,0.16)] text-lx-coral" : "border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.55)] text-lx-text")}>
      <Clock className="h-4 w-4" /> {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
    </span>
  )
}

export function YaelExam({ title, content, saved: savedProp }: Props) {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>({ kind: "intro" })
  const [timed, setTimed] = useState(true)
  const [endAt, setEndAt] = useState<number | null>(null)
  const [now, setNow] = useState(0)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [essay, setEssay] = useState("")
  const [marked, setMarked] = useState<string[]>([])
  const [qi, setQi] = useState(0)
  const [submitting, startSubmit] = useTransition()
  const saved = savedProp && savedProp.phase.kind !== "intro" ? savedProp : null

  const sections = content.sections
  const left = endAt ? Math.max(0, Math.ceil((endAt - now) / 1000)) : null

  // Save the progress on the server a moment after each change, so the exam continues on any device
  useEffect(() => {
    if (phase.kind === "intro") return
    const t = setTimeout(() => { void saveYaelProgress({ phase, endAt, timed, answers, essay, marked }) }, 800)
    return () => clearTimeout(t)
  }, [phase, endAt, timed, answers, essay, marked])

  useEffect(() => {
    if (!endAt) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [endAt])

  function startPhase(next: Phase) {
    const t = Date.now()
    setNow(t)
    setQi(0)
    setPhase(next)
    if (!timed || next.kind === "between" || next.kind === "intro") setEndAt(null)
    else setEndAt(t + (next.kind === "essay" ? content.essay.minutes : sections[next.index].minutes) * 60_000)
    window.scrollTo({ top: 0 })
  }

  function finishSection(index: number) {
    if (index < sections.length - 1) startPhase({ kind: "between", index })
    else startPhase({ kind: "essay" })
  }

  function submit() {
    startSubmit(async () => {
      const res = await submitYaelAttempt(answers, essay)
      if (!res.success) { toast.error(res.error); return }
      router.push(`/student/yael/attempts/${res.data.id}`)
    })
  }

  // Time is up: the section closes (as on the real exam), the essay is handed in
  useEffect(() => {
    if (left !== 0) return
    const t = setTimeout(() => {
      if (phase.kind === "section") finishSection(phase.index)
      else if (phase.kind === "essay") submit()
    }, 0)
    return () => clearTimeout(t)
    // finishSection/submit read the latest state through this render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, phase])

  /* ---------- Intro ---------- */
  if (phase.kind === "intro") {
    const total = sections.reduce((n, sec) => n + sec.questions.length, 0)
    return (
      <div className="mx-auto max-w-2xl px-5 py-8">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-2">Тренировочный экзамен · формат YAEL / YAELNET</p>
        <h1 className="mt-1 text-[38px] leading-tight text-lx-text">{title}</h1>
        <ul className="mt-5 space-y-2 text-[15px] text-ink">
          {sections.map((sec, i) => (
            <li key={i} className="flex justify-between rounded-[14px] border border-[rgba(246,230,204,0.14)] bg-[rgba(4,31,36,0.45)] px-4 py-2.5">
              <span>Раздел {i + 1}: дополнение предложений, два текста с вопросами, перефразирование</span>
              <span className="text-ink-2">{sec.questions.length} вопр. · {sec.minutes} мин</span>
            </li>
          ))}
          <li className="flex justify-between rounded-[14px] border border-[rgba(246,230,204,0.14)] bg-[rgba(4,31,36,0.45)] px-4 py-2.5">
            <span>Сочинение: 12–15 строк на иврите</span><span className="text-ink-2">{content.essay.minutes} мин</span>
          </li>
        </ul>
        <p className="mt-4 text-sm text-ink-2">
          Всего {total} вопросов. Как на настоящем экзамене, у каждого раздела своё время, а к закрытому разделу вернуться нельзя.
          Внутри раздела можно переходить между вопросами и отмечать вопросы закладкой «תזכורת», чтобы вернуться к ним.
          Результат с разбором ошибок — сразу после сдачи, сочинение проверит преподаватель.
        </p>
        <p className="mt-2 text-sm text-ink-2">
          За неверный ответ баллы не снимают — отвечайте на все вопросы. На настоящем экзамене засчитываются два раздела из трёх,
          но какие — неизвестно, поэтому одинаково старайтесь во всех.
        </p>
        <label className="mt-4 flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={!timed} onChange={(e) => setTimed(!e.target.checked)} className="h-4 w-4 accent-[#dfbd91]" />
          Тренировка без таймера
        </label>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {saved ? (
            <>
              <button type="button" onClick={() => {
                setAnswers(saved!.answers); setEssay(saved!.essay); setMarked(saved!.marked ?? []); setTimed(saved!.timed); setEndAt(saved!.endAt); setNow(Date.now()); setPhase(saved!.phase)
              }} className="lx-btn-sand inline-flex h-11 items-center rounded-full px-6 text-sm font-semibold">
                Продолжить экзамен ▶
              </button>
              <button type="button" onClick={() => { setAnswers({}); setEssay(""); setMarked([]); startPhase({ kind: "section", index: 0 }) }}
                className="text-sm font-medium text-ink-2 underline underline-offset-2">Начать этот экзамен заново</button>
            </>
          ) : (
            <button type="button" onClick={() => startPhase({ kind: "section", index: 0 })}
              className="lx-btn-sand inline-flex h-11 items-center rounded-full px-6 text-sm font-semibold">
              Начать экзамен ▶
            </button>
          )}
        </div>
      </div>
    )
  }

  /* ---------- Between sections ---------- */
  if (phase.kind === "between") {
    const sec = sections[phase.index]
    const answered = sec.questions.filter((q) => answers[q.id] !== undefined).length
    return (
      <div className="mx-auto max-w-xl px-5 py-12 text-center">
        <h2 className="text-[32px] leading-tight text-lx-text">Раздел {phase.index + 1} закрыт</h2>
        <p className="mt-2 text-ink-2">Отвечено {answered} из {sec.questions.length}. Можно перевести дух — время следующего раздела пойдёт после нажатия.</p>
        <button type="button" onClick={() => startPhase({ kind: "section", index: phase.index + 1 })}
          className="lx-btn-sand mt-6 inline-flex h-11 items-center rounded-full px-6 text-sm font-semibold">
          Раздел {phase.index + 2} ▶
        </button>
      </div>
    )
  }

  /* ---------- Essay ---------- */
  if (phase.kind === "essay") {
    const words = essay.trim() ? essay.trim().split(/\s+/).length : 0
    return (
      <div className="mx-auto max-w-3xl px-5 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[30px] leading-tight text-lx-text">Сочинение · חיבור</h2>
          <Timer left={left} />
        </div>
        <p className="mt-1 text-sm text-ink-2">Напишите 12–15 строк (примерно 100–130 слов) на иврите: выскажите своё мнение и обоснуйте его. Оценивают содержание, построение, богатство языка и грамотность; слишком короткое сочинение или не по теме получает минимальный балл.</p>
        <p className="mt-4 rounded-[16px] border border-[rgba(246,230,204,0.14)] bg-[rgba(4,31,36,0.45)] px-4 py-3 font-hebrew text-[20px] leading-relaxed text-ink" dir="rtl">{content.essay.topic}</p>
        <textarea
          dir="rtl"
          value={essay}
          onChange={(e) => setEssay(e.target.value)}
          rows={14}
          lang="he"
          className="mt-4 w-full rounded-[16px] border border-[rgba(246,230,204,0.2)] bg-[rgba(4,31,36,0.55)] px-4 py-3 font-hebrew text-[18px] leading-relaxed text-lx-text outline-none focus:border-[rgba(246,230,204,0.5)]"
          placeholder="כתבו כאן…"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <span className={cn("text-sm", words >= 100 ? "text-lx-glow" : "text-ink-2")}>{words} слов</span>
          <button type="button" onClick={submit} disabled={submitting}
            className="lx-btn-sand inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold disabled:opacity-60">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />} Сдать экзамен
          </button>
        </div>
      </div>
    )
  }

  /* ---------- Section ---------- */
  const sec = sections[phase.index]
  const q = sec.questions[qi]
  const firstOfType = qi === 0 || sec.questions[qi - 1].type !== q.type || sec.questions[qi - 1].passage !== q.passage
  const isMarked = marked.includes(q.id)
  const parts = q.type === "completion" ? q.stem.split(BLANK) : null

  return (
    <div className="mx-auto max-w-4xl px-5 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-2">Раздел {phase.index + 1} из {sections.length}</p>
          <h2 className="text-[24px] font-normal text-lx-text">
            <span className="font-hebrew" dir="rtl">{TYPE_LABEL[q.type].he}</span> · {TYPE_LABEL[q.type].ru}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <Timer left={left} />
          <button type="button" onClick={() => { if (confirm("Закрыть раздел? Вернуться к нему будет нельзя.")) finishSection(phase.index) }}
            className="lx-btn-ghost inline-flex h-9 items-center rounded-full px-4 text-sm font-medium">
            Закрыть раздел
          </button>
        </div>
      </div>

      <nav className="mt-4 flex flex-wrap gap-1.5" aria-label="Вопросы раздела">
        {sec.questions.map((x, i) => (
          <button key={x.id} type="button" onClick={() => setQi(i)} aria-current={i === qi ? "step" : undefined}
            className={cn("h-8 w-8 rounded-full text-xs font-semibold tabular-nums",
              i === qi ? "lx-btn-sand" : answers[x.id] !== undefined ? "border border-[rgba(131,198,190,0.55)] bg-[rgba(40,124,121,0.4)] text-lx-text" : "border border-[rgba(246,230,204,0.18)] bg-[rgba(4,31,36,0.45)] text-lx-cream hover:border-[rgba(246,230,204,0.4)]",
              marked.includes(x.id) && "ring-2 ring-[#dfbd91] ring-offset-2 ring-offset-[#062e32]")}>
            {i + 1}
          </button>
        ))}
      </nav>

      {firstOfType && (
        <div className="mt-4 rounded-[14px] border border-[rgba(246,230,204,0.14)] bg-[rgba(4,31,36,0.45)] px-4 py-2.5">
          <p className="font-hebrew text-[16px] leading-snug text-ink" dir="rtl">{TYPE_INSTRUCTION_HE[q.type]}</p>
          <p className="mt-1 text-sm text-ink-2">{TYPE_LABEL[q.type].hint}</p>
        </div>
      )}

      <div className={cn("mt-4 grid gap-4", q.passage !== null && "lg:grid-cols-[1fr_1.25fr]")}>
        {q.passage !== null && (
          <article className="max-h-[60vh] overflow-y-auto rounded-[18px] border border-[rgba(246,230,204,0.14)] bg-[rgba(4,31,36,0.45)] px-4 py-4 lg:order-2">
            <YaelPassage text={sec.passages[q.passage]} className="text-[18px] leading-[1.9]" />
          </article>
        )}
        <div>
          <p className="font-hebrew text-[20px] leading-relaxed text-ink" dir="rtl">
            <span className="me-2 text-ink-2">{qi + 1}.</span>
            {parts ? <>{parts[0]}<span className="mx-1 inline-block min-w-[70px] border-b-2 border-ink-3">&nbsp;</span>{parts.slice(1).join(BLANK)}</> : q.stem}
          </p>
          <ol className="mt-4 space-y-2" dir="rtl">
            {q.options.map((o, k) => (
              <li key={k}>
                <button type="button" onClick={() => setAnswers((a) => ({ ...a, [q.id]: k }))}
                  className={cn("ds-press flex w-full items-start gap-3 rounded-[14px] border-2 px-4 py-3 text-start",
                    answers[q.id] === k ? "lx-btn-sand" : "border-[rgba(246,230,204,0.2)] bg-[rgba(4,31,36,0.45)] text-lx-text hover:border-[rgba(246,230,204,0.45)]")}>
                  <span className="shrink-0 font-semibold">{OPTION_MARKS[k]}</span>
                  <span className="font-hebrew text-[18px] leading-snug">{o}</span>
                </button>
              </li>
            ))}
          </ol>
          <button type="button" onClick={() => setMarked((m) => (isMarked ? m.filter((x) => x !== q.id) : [...m, q.id]))}
            aria-pressed={isMarked}
            className={cn("mt-3 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium",
              isMarked ? "border border-[rgba(223,189,145,0.55)] bg-[rgba(223,189,145,0.14)] text-lx-sand" : "text-lx-cream hover:bg-[rgba(246,230,204,0.06)]")}>
            <Bookmark className="h-3.5 w-3.5" /> {isMarked ? "Отмечен «תזכורת» — вернуться позже" : "Отметить, чтобы вернуться (תזכורת)"}
          </button>
          <div className="mt-4 flex items-center justify-between gap-3">
            <button type="button" disabled={qi === 0} onClick={() => setQi(qi - 1)}
              className="lx-btn-ghost inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium disabled:opacity-40">
              <ArrowLeft className="h-4 w-4" /> Назад
            </button>
            {qi < sec.questions.length - 1 ? (
              <button type="button" onClick={() => setQi(qi + 1)}
                className="lx-btn-sand inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold">
                Дальше <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button type="button" onClick={() => finishSection(phase.index)}
                className="lx-btn-sand inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold">
                {phase.index < sections.length - 1 ? "Закончить раздел" : "К сочинению"} <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
