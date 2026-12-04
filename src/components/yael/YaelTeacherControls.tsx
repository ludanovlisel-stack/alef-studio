"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2, Pencil, Sparkles, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { BLANK, TYPE_LABEL, type YaelQuestion } from "@/lib/yael"
import {
  deleteYaelQuestion, deleteYaelTest, generateYaelTestDraft, newEssayTopicWithChatGPT, redoYaelQuestionWithChatGPT, reviewYaelEssay,
  setStudentYaelPrep, setYaelTestActive, updateYaelEssayTopic, updateYaelPassage, updateYaelQuestion,
} from "@/server/actions/yael"
import { YaelPassage } from "@/components/yael/YaelPassage"

const field = "w-full rounded-[12px] border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink-3"
const MARKS = ["(1)", "(2)", "(3)", "(4)"]

/* ---------- Student page: preparing for YAEL ---------- */

export function YaelPrepToggle({ studentId, on: initial }: { studentId: string; on: boolean }) {
  const [on, setOn] = useState(initial)
  const [pending, start] = useTransition()
  return (
    <button type="button" role="switch" aria-checked={on} disabled={pending} className="flex items-center gap-3 text-start"
      onClick={() => start(async () => {
        const res = await setStudentYaelPrep(studentId, !on)
        if (!res.success) { toast.error(res.error ?? "Не удалось сохранить"); return }
        setOn(!on)
        toast.success(!on ? "Ученик видит тренировочные экзамены YAEL" : "Экзамены YAEL скрыты")
      })}>
      <span className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", on ? "bg-emerald-500" : "bg-ink-3/40", pending && "opacity-60")}>
        <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[inset-inline-start]", on ? "start-[22px]" : "start-0.5")} />
      </span>
      <span className="text-sm font-medium text-foreground">{on ? "Да: в меню ученика есть «Экзамен YAEL»" : "Нет"}</span>
    </button>
  )
}

/* ---------- New test from the AI ---------- */

export function GenerateYaelTest() {
  const router = useRouter()
  const [themes, setThemes] = useState(["", "", ""])
  const [wish, setWish] = useState("")
  const [pending, start] = useTransition()
  return (
    <div className="rounded-[20px] border border-line p-5">
      <p className="text-sm font-medium text-ink">Новый тренировочный тест — пишет ChatGPT</p>
      <p className="text-xs text-ink-2">
        ChatGPT составит тест как на настоящем экзамене: три раздела по 22 вопроса (дополнение предложений, два текста с вопросами,
        перефразирование) и тему сочинения. Это занимает 2–5 минут. Тест сохранится скрытым: проверьте его и включите для учеников.
        Темы разделов можно не заполнять — тогда возьмутся стандартные.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {themes.map((t, i) => (
          <input key={i} value={t} onChange={(e) => setThemes((l) => l.map((x, j) => (j === i ? e.target.value : x)))}
            placeholder={`Тема раздела ${i + 1}, например «экология»`} className={field} />
        ))}
      </div>
      <input value={wish} onChange={(e) => setWish(e.target.value)} className={cn(field, "mt-2")}
        placeholder="Пожелание для ChatGPT (необязательно), например «больше вопросов на биньяны и предлоги»" />
      <button type="button" disabled={pending}
        onClick={() => start(async () => {
          const res = await generateYaelTestDraft(themes, wish)
          if (!res.success) { toast.error(res.error); return }
          toast.success("Тест готов — проверьте вопросы")
          router.push(`/teacher/yael/tests/${res.data.id}`)
        })}
        className="ds-press mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-lavgray px-5 text-sm font-medium text-ink hover:brightness-95 disabled:opacity-60">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
        {pending ? "ChatGPT составляет тест… (2–5 минут)" : "Создать тест"}
      </button>
    </div>
  )
}

/* ---------- Test actions ---------- */

export function YaelTestActions({ id, isActive }: { id: string; isActive: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const btn = "ds-press inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium text-ink hover:bg-neutral-soft disabled:opacity-50"
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={pending} className={btn}
        onClick={() => start(async () => {
          const res = await setYaelTestActive(id, !isActive)
          if (!res.success) toast.error(res.error ?? "Ошибка"); else router.refresh()
        })}>
        {isActive ? <><EyeOff className="h-3.5 w-3.5" /> Скрыть от учеников</> : <><Eye className="h-3.5 w-3.5" /> Показать ученикам</>}
      </button>
      <button type="button" disabled={pending} className={cn(btn, "text-rose-700")}
        onClick={() => {
          if (!confirm("Удалить тест вместе с попытками учеников? Это нельзя отменить.")) return
          start(async () => {
            const res = await deleteYaelTest(id)
            if (!res.success) toast.error(res.error ?? "Ошибка"); else { router.push("/teacher/yael"); router.refresh() }
          })
        }}>
        <Trash2 className="h-3.5 w-3.5" /> Удалить
      </button>
    </div>
  )
}

/* ---------- One question: view and edit ---------- */

export function YaelQuestionCard({ testId, index, q }: { testId: string; index: number; q: YaelQuestion }) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [stem, setStem] = useState(q.stem)
  const [options, setOptions] = useState(q.options)
  const [answer, setAnswer] = useState(q.answer)
  const [explanation, setExplanation] = useState(q.explanation)
  const [wish, setWish] = useState("")
  const [pending, start] = useTransition()
  const [asking, startAsk] = useTransition()

  if (!editing) {
    return (
      <div className="rounded-[16px] border border-line px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs text-ink-2">{index + 1}. {TYPE_LABEL[q.type].ru}</p>
          <div className="flex gap-1">
            <button type="button" onClick={() => setEditing(true)} aria-label="Редактировать" className="ds-press inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-2 hover:bg-neutral-soft"><Pencil className="h-4 w-4" /></button>
            <button type="button" aria-label="Удалить вопрос" disabled={pending} className="ds-press inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-2 hover:text-rose-700"
              onClick={() => { if (confirm("Удалить вопрос из теста?")) start(async () => { await deleteYaelQuestion(testId, q.id); router.refresh() }) }}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
        <p className="font-hebrew text-[18px] leading-relaxed text-ink" dir="rtl">{q.stem.split(BLANK).join(" ____ ")}</p>
        <ul className="mt-1 space-y-0.5" dir="rtl">
          {q.options.map((o, k) => (
            <li key={k} className={cn("rounded-[8px] px-2 py-0.5 font-hebrew text-[16px]", k === q.answer ? "bg-emerald-100 text-emerald-900" : "text-ink-2")}>{MARKS[k]} {o}</li>
          ))}
        </ul>
        {q.explanation && <p className="mt-1.5 text-sm text-ink-2">{q.explanation}</p>}
      </div>
    )
  }

  return (
    <div className="space-y-2 rounded-[16px] border-2 border-ink-3 px-4 py-3">
      <p className="text-xs text-ink-2">{index + 1}. {TYPE_LABEL[q.type].ru} — правка{q.type === "completion" ? ` (пропуск: ${BLANK})` : ""}</p>
      <textarea dir="rtl" value={stem} onChange={(e) => setStem(e.target.value)} rows={2} className={cn(field, "font-hebrew text-[17px]")} />
      {options.map((o, k) => (
        <div key={k} className="flex items-center gap-2">
          <input type="radio" name={`ans-${q.id}`} checked={answer === k} onChange={() => setAnswer(k)} aria-label="Правильный ответ" className="h-4 w-4 accent-[#171717]" />
          <span className="text-sm text-ink-2">{MARKS[k]}</span>
          <input dir="rtl" value={o} onChange={(e) => setOptions((l) => l.map((x, j) => (j === k ? e.target.value : x)))} className={cn(field, "font-hebrew text-[16px]")} />
        </div>
      ))}
      <textarea value={explanation} onChange={(e) => setExplanation(e.target.value)} rows={2} placeholder="Объяснение на русском" className={field} />
      <div className="flex flex-wrap gap-2 rounded-[12px] bg-neutral-soft/60 p-2">
        <input value={wish} onChange={(e) => setWish(e.target.value)} placeholder="Что изменить? Например: «сложнее», «другой глагол», «вопрос про слово в строке 3»"
          className={cn(field, "min-w-[220px] flex-1")} />
        <button type="button" disabled={asking}
          onClick={() => startAsk(async () => {
            const res = await redoYaelQuestionWithChatGPT(testId, q.id, wish)
            if (!res.success) { toast.error(res.error); return }
            setStem(res.data.stem); setOptions(res.data.options); setAnswer(res.data.answer); setExplanation(res.data.explanation)
            toast.success("ChatGPT переписал вопрос — проверьте и сохраните")
          })}
          className="ds-press inline-flex h-9 items-center gap-2 rounded-full bg-lavgray px-4 text-sm font-medium text-ink hover:brightness-95 disabled:opacity-60">
          {asking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} {asking ? "ChatGPT пишет…" : "Переделать с ChatGPT"}
        </button>
      </div>
      <div className="flex gap-2">
        <button type="button" disabled={pending}
          onClick={() => start(async () => {
            const res = await updateYaelQuestion(testId, q.id, { stem, options, answer, explanation })
            if (!res.success) { toast.error(res.error ?? "Ошибка"); return }
            setEditing(false)
            router.refresh()
          })}
          className="ds-press inline-flex h-9 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-white disabled:opacity-60">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} Сохранить
        </button>
        <button type="button" onClick={() => setEditing(false)} className="text-sm text-ink-2 underline underline-offset-2">Отмена</button>
      </div>
    </div>
  )
}

/* ---------- Reading passage: view and edit ---------- */

export function YaelPassageCard({ testId, sectionIndex, passageIndex, text }: { testId: string; sectionIndex: number; passageIndex: number; text: string }) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(text)
  const [pending, start] = useTransition()
  return (
    <details className="mt-3 rounded-[16px] bg-neutral-soft/50 px-4 py-3">
      <summary className="cursor-pointer text-sm font-medium text-ink">Текст {passageIndex + 1}</summary>
      {!editing ? (
        <>
          <YaelPassage text={text} className="mt-2 text-[17px] leading-[1.9]" />
          <button type="button" onClick={() => setEditing(true)} className="mt-2 inline-flex items-center gap-1.5 text-sm text-ink-2 underline underline-offset-2">
            <Pencil className="h-3.5 w-3.5" /> Править текст
          </button>
        </>
      ) : (
        <div className="mt-2 space-y-2">
          <p className="text-xs text-ink-2">Каждая строка — отдельная строка буклета (они нумеруются). Если меняете строки, проверьте вопросы «בשורה …».</p>
          <textarea dir="rtl" value={value} onChange={(e) => setValue(e.target.value)} rows={14} className={cn(field, "font-hebrew text-[16px] leading-relaxed")} />
          <div className="flex gap-2">
            <button type="button" disabled={pending}
              onClick={() => start(async () => {
                const res = await updateYaelPassage(testId, sectionIndex, passageIndex, value)
                if (!res.success) { toast.error(res.error ?? "Ошибка"); return }
                setEditing(false); router.refresh()
              })}
              className="ds-press inline-flex h-9 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-white disabled:opacity-60">
              {pending && <Loader2 className="h-4 w-4 animate-spin" />} Сохранить
            </button>
            <button type="button" onClick={() => { setValue(text); setEditing(false) }} className="text-sm text-ink-2 underline underline-offset-2">Отмена</button>
          </div>
        </div>
      )}
    </details>
  )
}

/* ---------- Essay topic ---------- */

export function YaelEssayTopicEditor({ testId, topic, minutes }: { testId: string; topic: string; minutes: number }) {
  const router = useRouter()
  const [value, setValue] = useState(topic)
  const [wish, setWish] = useState("")
  const [pending, start] = useTransition()
  const [asking, startAsk] = useTransition()
  return (
    <section className="mt-8 rounded-[20px] border border-line p-5">
      <h2 className="text-[18px] font-normal text-ink">Сочинение · {minutes} мин · 12–15 строк</h2>
      <textarea dir="rtl" value={value} onChange={(e) => setValue(e.target.value)} rows={2} className={cn(field, "mt-2 font-hebrew text-[18px]")} />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" disabled={pending || value.trim() === topic}
          onClick={() => start(async () => {
            const res = await updateYaelEssayTopic(testId, value)
            if (!res.success) { toast.error(res.error ?? "Ошибка"); return }
            toast.success("Тема сохранена"); router.refresh()
          })}
          className="ds-press inline-flex h-9 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-white disabled:opacity-40">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} Сохранить тему
        </button>
        <input value={wish} onChange={(e) => setWish(e.target.value)} placeholder="Пожелание к теме, например «про работу»" className={cn(field, "min-w-[200px] flex-1")} />
        <button type="button" disabled={asking}
          onClick={() => startAsk(async () => {
            const res = await newEssayTopicWithChatGPT(wish)
            if (!res.success) { toast.error(res.error); return }
            setValue(res.data.topic)
            toast.success("Новая тема от ChatGPT — сохраните, если подходит")
          })}
          className="ds-press inline-flex h-9 items-center gap-2 rounded-full bg-lavgray px-4 text-sm font-medium text-ink hover:brightness-95 disabled:opacity-60">
          {asking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Другая тема от ChatGPT
        </button>
      </div>
    </section>
  )
}

/* ---------- Essay grading ---------- */

export function EssayGradeForm({ attemptId, score, feedback }: { attemptId: string; score: number | null; feedback: string | null }) {
  const router = useRouter()
  const [value, setValue] = useState(score ?? 7)
  const [text, setText] = useState(feedback ?? "")
  const [pending, start] = useTransition()
  return (
    <div className="mt-4 rounded-[20px] border-2 border-ink-3 p-5">
      <p className="text-sm font-medium text-ink">Оценка сочинения</p>
      <div className="mt-2 flex items-center gap-3">
        <input type="range" min={0} max={10} value={value} onChange={(e) => setValue(Number(e.target.value))} className="flex-1 accent-[#171717]" aria-label="Оценка от 0 до 10" />
        <span className="w-12 text-center text-[20px] font-semibold text-ink">{value}/10</span>
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder="Комментарий для ученика: что хорошо, какие ошибки, что улучшить" className={cn(field, "mt-3")} />
      <button type="button" disabled={pending}
        onClick={() => start(async () => {
          const res = await reviewYaelEssay(attemptId, value, text)
          if (!res.success) { toast.error(res.error ?? "Ошибка"); return }
          toast.success("Оценка сохранена — ученик её увидит")
          router.refresh()
        })}
        className="ds-press mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-white disabled:opacity-60">
        {pending && <Loader2 className="h-4 w-4 animate-spin" />} {score === null ? "Сохранить оценку" : "Обновить оценку"}
      </button>
    </div>
  )
}
