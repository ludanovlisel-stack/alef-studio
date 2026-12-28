"use client"

import Link from "next/link"
import { useMemo, useState, useTransition } from "react"
import { ArrowLeft, Check, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { shuffle } from "@/lib/shuffle"
import type { SchoolContent, SchoolTask } from "@/lib/school-lessons"
import { saveSchoolProgress } from "@/server/actions/school-lessons"

interface Props {
  lesson: { id: string; title: string; emoji: string; label: string }
  content: SchoolContent
  bestScore?: number
  /** The teacher checks the lesson: nothing is saved */
  preview?: boolean
  backHref: string
}

type Step = { kind: "learn" } | { kind: "task"; task: SchoolTask; reading: boolean; n: number } | { kind: "writing" } | { kind: "done" }

const hasHebrew = (v: string) => /[֐-׿]/.test(v)
/** A Russian line with Hebrew words reads left to right even when it starts with a Hebrew one */
const dirOf = (v: string) => (/[а-яё]/i.test(v) ? "ltr" : "auto")

/** Explanation → tasks → text with questions → writing task → result */
export function SchoolLessonPlayer({ lesson, content, bestScore = 0, preview, backHref }: Props) {
  const steps = useMemo<Step[]>(() => {
    const list: Step[] = [{ kind: "learn" }]
    const qs = [...content.tasks.map((task) => ({ task, reading: false })), ...(content.reading.text ? content.reading.questions.map((task) => ({ task, reading: true })) : [])]
    qs.forEach((q, n) => list.push({ kind: "task", task: { ...q.task, options: shuffle(q.task.options) }, reading: q.reading, n }))
    if (content.writing.task) list.push({ kind: "writing" })
    list.push({ kind: "done" })
    return list
  }, [content])
  const total = steps.filter((s) => s.kind === "task").length

  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [right, setRight] = useState(0)
  const [saved, startSave] = useTransition()
  const step = steps[at]

  function next() {
    const nextAt = Math.min(at + 1, steps.length - 1)
    setPicked(null)
    setAt(nextAt)
    if (steps[nextAt].kind === "done" && !preview && total) {
      startSave(async () => { await saveSchoolProgress(lesson.id, (right / total) * 100) })
    }
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function choose(option: string) {
    if (picked || step.kind !== "task") return
    setPicked(option)
    if (option === step.task.answer) setRight((n) => n + 1)
  }

  const score = total ? Math.round((right / total) * 100) : 0
  const progress = Math.round((at / (steps.length - 1)) * 100)

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6">
      <div className="flex items-center gap-3">
        <Link href={backHref} className="ds-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-slate-600 shadow-sm hover:text-slate-900" aria-label="Назад">
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">{lesson.label}{preview ? " · проверка" : ""}</p>
          <h1 className="truncate text-[20px] font-semibold text-slate-900">{lesson.emoji} {lesson.title}</h1>
        </div>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
        <div className="h-full rounded-full bg-sky-500 transition-[width]" style={{ width: `${progress}%` }} />
      </div>

      {step.kind === "learn" && (
        <section className="mt-6 space-y-5 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
          <p className="whitespace-pre-line text-body leading-relaxed text-slate-800">{content.intro}</p>
          {content.points.length > 0 && (
            <div className="rounded-xl bg-sky-50 p-4">
              <p className="text-sm font-semibold text-sky-800">Запомни</p>
              <ul className="mt-2 space-y-1.5">
                {content.points.map((p, i) => <li key={i} className="flex gap-2 text-[15px] text-slate-800"><span className="text-sky-600">•</span><span dir={dirOf(p)}>{p}</span></li>)}
              </ul>
            </div>
          )}
          {content.examples.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-slate-700">Примеры</p>
              <ul className="mt-2 divide-y divide-slate-100">
                {content.examples.map((e, i) => (
                  <li key={i} className="py-2.5">
                    <p dir="rtl" className="font-hebrew text-[20px] text-slate-900">{e.he}</p>
                    {e.ru && <p className="text-sm text-slate-600">{e.ru}</p>}
                    {e.note && <p className="text-sm text-sky-700">{e.note}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <button type="button" onClick={next} className="ds-press inline-flex h-12 items-center rounded-xl bg-slate-900 px-6 text-[15px] font-semibold text-white hover:bg-slate-800">
            {total ? "К заданиям ▶" : "Дальше ▶"}
          </button>
        </section>
      )}

      {step.kind === "task" && (
        <section className="mt-6 space-y-4">
          {step.reading && (
            <details open={step.n === content.tasks.length} className="rounded-2xl bg-white p-5 shadow-sm">
              <summary className="cursor-pointer text-sm font-semibold text-slate-700">Текст: {content.reading.title || "прочитай"}</summary>
              <div dir="rtl" className="mt-3 whitespace-pre-line font-hebrew text-lead leading-loose text-slate-900">{content.reading.text}</div>
            </details>
          )}
          <div className="rounded-2xl bg-white p-5 shadow-sm sm:p-6">
            <p className="text-xs font-semibold text-slate-500">Задание {step.n + 1} из {total}</p>
            <p dir={dirOf(step.task.question)} className={cn("mt-2 text-[17px] font-medium text-slate-900", hasHebrew(step.task.question) && "font-hebrew text-[19px]")}>{step.task.question}</p>
            {step.task.he && <p dir="rtl" className="mt-3 rounded-xl bg-slate-50 p-3 font-hebrew text-[21px] leading-relaxed text-slate-900">{step.task.he}</p>}
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {step.task.options.map((o) => {
                const isAnswer = o === step.task.answer
                const isPicked = o === picked
                return (
                  <button key={o} type="button" onClick={() => choose(o)} disabled={!!picked} dir={dirOf(o)}
                    className={cn(
                      "ds-press flex min-h-12 items-center justify-between gap-2 rounded-xl border-2 px-4 py-2.5 text-start text-body text-slate-900",
                      hasHebrew(o) && "font-hebrew text-[19px]",
                      !picked && "border-slate-200 hover:border-sky-400",
                      picked && isAnswer && "border-emerald-500 bg-emerald-50",
                      picked && isPicked && !isAnswer && "border-rose-400 bg-rose-50",
                      picked && !isPicked && !isAnswer && "border-slate-100 opacity-60",
                    )}>
                    <span>{o}</span>
                    {picked && isAnswer && <Check className="h-5 w-5 shrink-0 text-emerald-600" />}
                    {picked && isPicked && !isAnswer && <X className="h-5 w-5 shrink-0 text-rose-600" />}
                  </button>
                )
              })}
            </div>
            {picked && (
              <div className={cn("mt-4 rounded-xl p-4", picked === step.task.answer ? "bg-emerald-50" : "bg-amber-50")}>
                <p className="font-semibold text-slate-900">{picked === step.task.answer ? "Верно! 🎉" : <>Правильный ответ: <span dir="auto" className="font-hebrew">{step.task.answer}</span></>}</p>
                {step.task.explain && <p dir={dirOf(step.task.explain)} className="mt-1 text-[15px] text-slate-700">{step.task.explain}</p>}
                <button type="button" onClick={next} className="ds-press mt-3 inline-flex h-11 items-center rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-800">Дальше ▶</button>
              </div>
            )}
          </div>
        </section>
      )}

      {step.kind === "writing" && (
        <section className="mt-6 space-y-4 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
          <p className="text-sm font-semibold text-slate-700">✍️ Письменное задание</p>
          <p dir={dirOf(content.writing.task)} className="whitespace-pre-line text-body leading-relaxed text-slate-900">{content.writing.task}</p>
          {content.writing.tips.length > 0 && (
            <ul className="space-y-1.5 rounded-xl bg-amber-50 p-4">
              {content.writing.tips.map((t, i) => <li key={i} dir={dirOf(t)} className="text-[15px] text-slate-800">💡 {t}</li>)}
            </ul>
          )}
          <p className="text-sm text-slate-500">Напиши текст в тетради или в документе и покажи преподавателю на уроке.</p>
          <button type="button" onClick={next} className="ds-press inline-flex h-12 items-center rounded-xl bg-slate-900 px-6 text-[15px] font-semibold text-white hover:bg-slate-800">Готово ▶</button>
        </section>
      )}

      {step.kind === "done" && (
        <section className="mt-6 rounded-2xl bg-white p-6 text-center shadow-sm">
          <p className="text-[44px]">{score >= 80 ? "🏆" : score >= 50 ? "👍" : "💪"}</p>
          <p className="mt-2 text-title font-semibold text-slate-900">{total ? `${right} из ${total} верно · ${score}%` : "Урок пройден"}</p>
          {!preview && bestScore > 0 && <p className="mt-1 text-sm text-slate-500">Лучший результат раньше: {bestScore}%</p>}
          {saved && <p className="mt-1 text-xs text-slate-400">Сохраняю…</p>}
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => { setAt(0); setRight(0); setPicked(null) }} className="ds-press inline-flex h-11 items-center rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Пройти ещё раз</button>
            <Link href={backHref} className="ds-press inline-flex h-11 items-center rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-800">К урокам</Link>
          </div>
        </section>
      )}
    </div>
  )
}
