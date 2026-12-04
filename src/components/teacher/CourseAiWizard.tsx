"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ArrowDown, ArrowUp, Loader2, Plus, Sparkles, X } from "lucide-react"
import { toast } from "sonner"
import { cn, getLevelLabel } from "@/lib/utils"
import type { CoursePlan } from "@/server/services/lesson-builder"
import { createCourseAction, planCourseAction } from "@/server/actions/course-ai"

const LEVELS = ["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE"]
const field = "w-full rounded-[12px] border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink-3"

/** Level → AI syllabus → the teacher edits it → lessons are written in the background */
export function CourseAiWizard() {
  const router = useRouter()
  const [level, setLevel] = useState("ALEF")
  const [count, setCount] = useState(20)
  const [focus, setFocus] = useState("")
  const [plan, setPlan] = useState<CoursePlan | null>(null)
  const [planning, startPlan] = useTransition()
  const [creating, startCreate] = useTransition()

  const setLesson = (i: number, patch: Partial<CoursePlan["lessons"][number]>) =>
    setPlan((p) => p && { ...p, lessons: p.lessons.map((l, j) => (j === i ? { ...l, ...patch } : l)) })
  const move = (i: number, d: -1 | 1) => setPlan((p) => {
    if (!p) return p
    const l = [...p.lessons]
    const j = i + d
    if (j < 0 || j >= l.length) return p
    ;[l[i], l[j]] = [l[j], l[i]]
    return { ...p, lessons: l }
  })

  return (
    <div className="space-y-4">
      <section className="grid gap-3 rounded-[20px] border border-line p-5 sm:grid-cols-[160px_120px_1fr]">
        <label className="space-y-1"><span className="text-sm font-medium text-ink">Уровень</span>
          <select value={level} onChange={(e) => setLevel(e.target.value)} className={field}>
            {LEVELS.map((l) => <option key={l} value={l}>{getLevelLabel(l, "ru")}</option>)}
          </select>
        </label>
        <label className="space-y-1"><span className="text-sm font-medium text-ink">Уроков</span>
          <input type="number" min={4} max={30} value={count} onChange={(e) => setCount(parseInt(e.target.value) || 20)} className={field} />
        </label>
        <label className="space-y-1"><span className="text-sm font-medium text-ink">Пожелания (необязательно)</span>
          <input value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="например: для репатриантов, больше бытовых ситуаций" className={field} />
        </label>
        <div className="sm:col-span-3">
          <button type="button" disabled={planning}
            onClick={() => {
              if (plan && !confirm("Составить новый план вместо текущего?")) return
              startPlan(async () => {
                const res = await planCourseAction(level, count, focus)
                if (!res.success) { toast.error(res.error); return }
                setPlan(res.data)
              })
            }}
            className="ds-press inline-flex h-10 items-center gap-2 rounded-full bg-lavgray px-5 text-sm font-medium text-ink hover:brightness-95 disabled:opacity-60">
            {planning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {planning ? "ИИ составляет план… (до минуты)" : plan ? "Составить план заново" : "Составить план курса"}
          </button>
        </div>
      </section>

      {plan && (
        <section className="rounded-[20px] border border-line p-5">
          <p className="text-sm font-medium text-ink">План курса — проверьте и поправьте</p>
          <div className="mt-3 grid gap-2">
            <input value={plan.title} onChange={(e) => setPlan({ ...plan, title: e.target.value })} placeholder="Название курса" className={cn(field, "text-[16px] font-medium")} />
            <textarea value={plan.description} onChange={(e) => setPlan({ ...plan, description: e.target.value })} rows={2} placeholder="Описание для ученика" className={field} />
          </div>
          <ol className="mt-4 space-y-2">
            {plan.lessons.map((l, i) => (
              <li key={i} className="grid grid-cols-[28px_1fr_auto] items-start gap-2 rounded-[14px] bg-neutral-soft/50 p-2.5">
                <span className="pt-2 text-center text-sm tabular-nums text-ink-2">{i + 1}</span>
                <div className="grid gap-1.5">
                  <input value={l.title} onChange={(e) => setLesson(i, { title: e.target.value })} className={field} aria-label="Название урока" />
                  <textarea value={l.topic} onChange={(e) => setLesson(i, { topic: e.target.value })} rows={2} className={cn(field, "text-xs")} aria-label="Что даёт урок" />
                </div>
                <div className="flex flex-col gap-1">
                  <button type="button" onClick={() => move(i, -1)} aria-label="Выше" className="ds-press inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-2 hover:bg-surface"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => move(i, 1)} aria-label="Ниже" className="ds-press inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-2 hover:bg-surface"><ArrowDown className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => setPlan({ ...plan, lessons: plan.lessons.filter((_, j) => j !== i) })} aria-label="Убрать урок"
                    className="ds-press inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-2 hover:text-rose-700"><X className="h-3.5 w-3.5" /></button>
                </div>
              </li>
            ))}
          </ol>
          <button type="button" onClick={() => setPlan({ ...plan, lessons: [...plan.lessons, { title: "", topic: "" }] })}
            className="ds-press mt-3 inline-flex h-9 items-center gap-2 rounded-full border border-line px-4 text-sm text-ink hover:bg-neutral-soft">
            <Plus className="h-4 w-4" /> Урок
          </button>

          <div className="mt-5 rounded-[14px] bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Будет создано {plan.lessons.filter((l) => l.title.trim()).length} уроков по 60 минут с упражнениями и карточками.
            Они пишутся в фоне по одному (1–2 минуты на урок) — страницу можно закрыть. Курс сначала скрыт от учеников:
            проверьте уроки (кнопка «Проверить иврит» в каждом) и опубликуйте курс.
          </div>
          <button type="button" disabled={creating}
            onClick={() => startCreate(async () => {
              const res = await createCourseAction(level, { ...plan, lessons: plan.lessons.filter((l) => l.title.trim()) })
              if (!res.success) { toast.error(res.error); return }
              toast.success("Курс создан — уроки пишутся")
              router.push(`/teacher/courses/${res.data.id}`)
            })}
            className="ds-press mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-medium text-white hover:bg-ink-hover disabled:opacity-60">
            {creating && <Loader2 className="h-4 w-4 animate-spin" />} Создать курс
          </button>
        </section>
      )}
    </div>
  )
}
