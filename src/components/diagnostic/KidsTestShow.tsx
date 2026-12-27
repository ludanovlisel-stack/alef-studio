"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowRight, Check, Eye, Lightbulb, RotateCcw, Volume2, X } from "lucide-react"
import { nextStep, skippedLevels } from "@/lib/diagnostic-path"
import {
  KIDS_GROUPS, KIDS_PARTS, KIDS_PASS, kidsScore, stepLabel,
  type KidsGroup, type KidsMark, type KidsStepResult, type KidsTaskRow,
} from "@/lib/kids-test"
import { saveKidsShow } from "@/server/actions/kids-test"
import { SaveShownResult, type ShowStudent } from "./SaveShownResult"

export interface KidsShowStep { group: KidsGroup; step: number; tasks: KidsTaskRow[] }

type Done = { mark?: KidsMark; picked?: string }

const MARKS: Array<{ mark: KidsMark; label: string; icon: typeof Check }> = [
  { mark: 1, label: "Получилось", icon: Check },
  { mark: 0.5, label: "С подсказкой", icon: Lightbulb },
  { mark: 0, label: "Пока нет", icon: ArrowRight },
]

/** Emoji options are pictures, big; words are text */
const isPicture = (s: string) => /\p{Extended_Pictographic}/u.test(s) && !/[א-תa-zа-яё]/i.test(s)

/**
 * The children's test on the shared screen. The child sees one task and answers aloud; the teacher marks it.
 * Nothing on the screen says «wrong», and the points stay closed at the end until the teacher opens them.
 */
export function KidsTestShow({ steps: all, students, studentId, preset }: {
  steps: KidsShowStep[]
  students: ShowStudent[]
  studentId?: string
  preset?: { group: KidsGroup; step: number } | null
}) {
  const groups = KIDS_GROUPS.filter((g) => all.some((s) => s.group === g.key))
  const [group, setGroup] = useState<KidsGroup | null>(() => (groups.some((g) => g.key === preset?.group) ? preset!.group : null))
  const steps = useMemo(() => all.filter((s) => s.group === group), [all, group])
  const [at, setAt] = useState(() => Math.max(0, all.filter((s) => s.group === preset?.group).findIndex((s) => s.step === preset?.step)))
  const [taskIdx, setTaskIdx] = useState(0)
  const [done, setDone] = useState<Record<string, Done>>({})
  const [results, setResults] = useState<Record<number, boolean>>({}) // by index of the step: passed?
  const [between, setBetween] = useState<{ from: number; to: number } | null>(null)
  const [finalIdx, setFinalIdx] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const [heard, setHeard] = useState(false) // the teacher opened the text of a listening task
  const audio = useRef<HTMLAudioElement | null>(null)
  const title = useRef<HTMLHeadingElement>(null)

  useEffect(() => () => audio.current?.pause(), [])

  const order = useMemo(() => steps.map((_, i) => i), [steps])
  const current = steps[at]
  const task = current?.tasks[taskIdx]
  const d: Done = (task && done[task.id]) || {}

  const marksOf = (i: number) => steps[i].tasks.flatMap((t) => {
    const mark = done[t.id]?.mark
    return mark === undefined ? [] : [{ part: t.part, mark }]
  })

  function toTask(i: number) {
    audio.current?.pause()
    setHeard(false)
    setTaskIdx(i)
    requestAnimationFrame(() => title.current?.focus())
  }

  function goToStep(i: number) {
    const free = steps[i].tasks.findIndex((t) => done[t.id]?.mark === undefined)
    setBetween(null); setFinalIdx(null); setOpen(false)
    setAt(i)
    toTask(Math.max(0, free))
  }

  function finish(stopped: boolean, marks = marksOf(at)) {
    audio.current?.pause()
    if (stopped) {
      if (marks.length) setResults({ ...results, [at]: false })
      return setFinalIdx(at)
    }
    const next = { ...results, [at]: kidsScore(marks).score >= KIDS_PASS }
    setResults(next)
    const step = nextStep(order, new Map(Object.entries(next).map(([i, ok]) => [Number(i), ok])), at)
    if (step.go !== undefined) setBetween({ from: at, to: step.go })
    else setFinalIdx(step.final)
  }

  /** Marks the task and goes on */
  function mark(value: KidsMark) {
    if (!task) return
    setDone({ ...done, [task.id]: { ...d, mark: value } })
    if (taskIdx + 1 < current.tasks.length) return toTask(taskIdx + 1)
    finish(false, current.tasks.flatMap((t) => {
      const m = t.id === task.id ? value : done[t.id]?.mark
      return m === undefined ? [] : [{ part: t.part, mark: m }]
    }))
  }

  function play() {
    if (!task?.audioUrl) return
    audio.current?.pause()
    audio.current = new Audio(task.audioUrl)
    void audio.current.play().catch(() => setHeard(true))
  }

  function restart() {
    setDone({}); setResults({}); setBetween(null); setFinalIdx(null); setOpen(false); setAt(0); setTaskIdx(0); setHeard(false)
    setGroup(groups.length > 1 ? null : group)
  }

  const answers = (i: number): KidsStepResult["answers"] => steps[i].tasks.flatMap((t) => {
    const x = done[t.id]
    if (x?.mark === undefined) return []
    return [{ part: t.part, task: t.textRu, he: [t.passage, t.textHe, t.say].filter(Boolean).join("\n"), answer: x.picked ?? "", mark: x.mark }]
  })

  const primary = "ds-press lx-btn-sand inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-base font-semibold"
  const ghost = "ds-press lx-btn-ghost inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 text-base font-medium"
  const partLabel = KIDS_PARTS.find((p) => p.key === task?.part)?.label

  return (
    <div className="flex h-dvh flex-col bg-[rgba(10,38,60,0.6)]">
      <header className="flex items-center justify-between gap-3 border-b border-neutral-soft px-5 py-3">
        <div className="min-w-0">
          <p className="text-sm text-ink-2">
            {finalIdx !== null ? "Тест закончен" : !group ? "Выберите возраст" : between || !task ? stepLabel(group, current?.step ?? 1) : `${partLabel} · ${taskIdx + 1} из ${current.tasks.length}`}
          </p>
          <h1 className="text-title font-normal leading-tight text-ink">Игра-знакомство с ивритом</h1>
        </div>
        <button type="button" className="lx-btn-ghost flex h-11 w-11 shrink-0 items-center justify-center rounded-full" onClick={() => window.close()} aria-label="Закрыть вкладку"><X className="h-4 w-4" /></button>
      </header>

      {group && (
        <nav aria-label="Ступени теста" className="flex items-center gap-2 overflow-x-auto border-b border-neutral-soft px-5 py-2 scrollbar-thin">
          {steps.map((s, i) => {
            const active = i === at && finalIdx === null && !between
            return (
              <button key={s.step} type="button" onClick={() => goToStep(i)} aria-current={active ? "step" : undefined}
                className={`ds-press inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium ${active ? "lx-btn-sand" : "lx-btn-ghost"}`}>
                {results[i] && <Check className="h-4 w-4" aria-label="пройдена" />}
                {stepLabel(group, s.step)}
              </button>
            )
          })}
        </nav>
      )}

      <main className="min-h-0 flex-1 overflow-y-auto px-5 py-6">
        <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center gap-6">
          {!group ? (
            groups.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {groups.map((g) => (
                  <button key={g.key} type="button" onClick={() => { setGroup(g.key); setAt(0); setTaskIdx(0) }}
                    className="ds-press lx-btn-ghost min-h-24 rounded-3xl px-6 text-xl font-medium">{g.label}</button>
                ))}
              </div>
            ) : <p className="text-center text-lg text-ink">В тесте пока нет утверждённых заданий. Проверьте их на странице «Детский тест».</p>
          ) : finalIdx !== null ? (
            <div className="space-y-6 text-center">
              <p className="font-display text-4xl text-ink">Отличная работа!</p>
              <p className="text-3xl text-ink"><bdi className="hebrew-text" lang="he">כׇּל הַכָּבוֹד!</bdi></p>
              {!open ? (
                <button type="button" onClick={() => setOpen(true)} className={ghost}><Eye className="h-4 w-4" aria-hidden="true" /> Итог для преподавателя</button>
              ) : (
                <div className="space-y-4">
                  <p className="text-lg text-ink">Начинать уроки с: <b>{stepLabel(group, steps[finalIdx].step)}</b></p>
                  <ul className="mx-auto max-w-md space-y-2 text-start">
                    {steps.map((s, i) => {
                      const skipped = skippedLevels(order, [...Object.keys(results).map(Number), finalIdx]).includes(i)
                      if (!(i in results) && !skipped) return null
                      const { score, parts } = kidsScore(marksOf(i))
                      return (
                        <li key={s.step} className="rounded-2xl bg-neutral-soft px-4 py-3 text-ink">
                          <p className="flex justify-between gap-3"><span className="font-medium">{stepLabel(group, s.step)}</span><span className="text-ink-2">{skipped ? "пропущена, легко" : `${score} из 100`}</span></p>
                          {!skipped && (
                            <ul className="mt-2 space-y-1 text-sm text-ink-2">
                              {KIDS_PARTS.filter((p) => parts[p.key] !== undefined).map((p) => <li key={p.key} className="flex justify-between gap-3"><span>{p.label}</span><span>{parts[p.key]}</span></li>)}
                            </ul>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                  {students.length > 0 && (
                    <SaveShownResult students={students} preset={studentId} levelLabel={stepLabel(group, steps[finalIdx].step)}
                      onSave={(id) => saveKidsShow(id, {
                        group, finalStep: steps[finalIdx].step,
                        steps: steps.flatMap((s, i) => (i in results ? [{ step: s.step, passed: results[i], answers: answers(i) }] : [])),
                      })} />
                  )}
                </div>
              )}
              <div><button type="button" onClick={restart} className={ghost}><RotateCcw className="h-4 w-4" aria-hidden="true" /> Начать заново</button></div>
            </div>
          ) : between ? (
            <div className="space-y-6 text-center">
              <p className="font-display text-4xl text-ink">{results[between.from] ? "Здорово получается!" : "Хорошо поработали!"}</p>
              <div className="flex flex-wrap justify-center gap-3">
                <button type="button" onClick={() => goToStep(between.to)} className={primary}>Дальше: {stepLabel(group, steps[between.to].step)} <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
                <button type="button" onClick={() => { setFinalIdx(results[between.from] ? between.to : between.from); setBetween(null) }} className={ghost}>Закончить</button>
              </div>
            </div>
          ) : task ? (
            <>
              {task.picture && <p className="text-center text-[88px] leading-none" aria-hidden="true">{task.picture}</p>}
              <h2 ref={title} tabIndex={-1} className="text-center text-2xl text-ink outline-none" dir="auto">{task.textRu}</h2>
              {task.passage && <p className="hebrew-text whitespace-pre-line rounded-3xl bg-neutral-soft px-6 py-5 text-2xl leading-relaxed text-ink" dir="rtl" lang="he">{task.passage}</p>}
              {task.textHe && <p className="text-center text-4xl leading-relaxed text-ink"><bdi className="hebrew-text" lang="he">{task.textHe}</bdi></p>}
              {task.say && (
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {task.audioUrl && <button type="button" onClick={play} className={primary}><Volume2 className="h-5 w-5" aria-hidden="true" /> Послушать</button>}
                  {heard ? <p className="text-3xl text-ink"><bdi className="hebrew-text" lang="he">{task.say}</bdi></p>
                    : <button type="button" onClick={() => setHeard(true)} className={ghost}><Eye className="h-4 w-4" aria-hidden="true" /> Показать слова</button>}
                </div>
              )}
              {task.kind === "choice" && (
                <div className={`grid gap-3 ${task.options.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
                  {task.options.map((o) => {
                    const right = !!d.picked && o === task.correctAnswer
                    return (
                      <button key={o} type="button" dir="auto" aria-pressed={d.picked === o} onClick={() => setDone({ ...done, [task.id]: { ...d, picked: o } })}
                        className={`ds-press flex min-h-24 items-center justify-center gap-2 rounded-3xl border-2 px-3 py-4 text-ink ${isPicture(o) ? "text-6xl" : "hebrew-text text-2xl"} ${right ? "border-lx-sand bg-lx-sand/15" : d.picked === o ? "border-ink-2" : "border-line hover:border-ink-3"}`}>
                        {o}{right && <Check className="h-6 w-6 shrink-0 text-lx-sand" aria-label="верный ответ" />}
                      </button>
                    )
                  })}
                </div>
              )}
            </>
          ) : null}
        </div>
      </main>

      {group && task && finalIdx === null && !between && (
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-soft px-5 py-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Отметка преподавателя">
            {MARKS.map((m) => {
              // After the child picked an option the likely mark stands out; the teacher still decides
              const likely = task.kind === "choice" && d.picked ? (d.picked === task.correctAnswer ? 1 : 0) === m.mark : d.mark === m.mark
              return <button key={m.mark} type="button" onClick={() => mark(m.mark)} className={likely ? primary : ghost}><m.icon className="h-4 w-4" aria-hidden="true" /> {m.label}</button>
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            {taskIdx > 0 && <button type="button" onClick={() => toTask(taskIdx - 1)} className="min-h-11 rounded-full px-3 text-sm text-ink-2 underline-offset-4 hover:underline">Назад</button>}
            <button type="button" onClick={() => finish(true)} className="min-h-11 rounded-full px-3 text-sm text-ink-2 underline-offset-4 hover:underline">Закончить здесь</button>
          </div>
        </footer>
      )}
    </div>
  )
}
