"use client"

import Link from "next/link"
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Eye, EyeOff, Loader2, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { BAGRUT_TRACKS, bagrutTopicsFor, GRADE_LETTERS, GRADE_TOPICS, type BagrutTrack } from "@/lib/school-curriculum"
import type { SchoolContent, SchoolTask } from "@/lib/school-lessons"
import { fieldClass } from "@/components/ui/input"
import {
  deleteSchoolLesson, generateSchoolLessonDraft, saveSchoolLesson, setSchoolLessonActive, setStudentSchool,
} from "@/server/actions/school-lessons"

const field = `${fieldClass} py-2.5`
const he = cn(field, "font-hebrew text-[17px]")

/* ---------- Student page: grade at school and the bagrut ---------- */

export function SchoolGradeControl({ studentId, grade, bagrutTrack }: { studentId: string; grade: number | null; bagrutTrack: string | null }) {
  const [g, setG] = useState<number | null>(grade)
  const [track, setTrack] = useState<string>(bagrutTrack === "syntax" || bagrutTrack === "forms" ? bagrutTrack : "")
  const [pending, start] = useTransition()
  function save(nextGrade: number | null, nextTrack: string) {
    start(async () => {
      const res = await setStudentSchool(studentId, nextGrade, nextTrack || null)
      if (!res.success) { toast.error(res.error ?? "Не удалось сохранить"); return }
      setG(nextGrade)
      setTrack(nextTrack)
      toast.success("Сохранено")
    })
  }
  return (
    <div className="flex flex-wrap items-end gap-4">
      <label className="space-y-1.5">
        <span className="block text-xs text-muted-foreground">Класс в израильской школе</span>
        <select value={g ?? ""} disabled={pending} onChange={(e) => save(e.target.value ? Number(e.target.value) : null, track)} className={cn(field, "w-52")}>
          <option value="">— не выбран —</option>
          {GRADE_LETTERS.map((l, i) => <option key={l} value={i + 1}>{i + 1} класс ({l})</option>)}
        </select>
      </label>
      <label className="space-y-1.5">
        <span className="block text-xs text-muted-foreground">Багрут по ивриту</span>
        <select value={track} disabled={pending} onChange={(e) => save(g, e.target.value)} className={cn(field, "w-64")}>
          <option value="">Не готовится</option>
          <option value="syntax">Готовится · {BAGRUT_TRACKS.syntax.he} (синтаксис)</option>
          <option value="forms">Готовится · {BAGRUT_TRACKS.forms.he} (морфология)</option>
        </select>
      </label>
      {pending && <Loader2 className="mb-2.5 h-4 w-4 animate-spin text-ink-2" />}
    </div>
  )
}

/* ---------- List actions on the kids page ---------- */

export function SchoolLessonActions({ id, isActive }: { id: string; isActive: boolean }) {
  const [pending, start] = useTransition()
  const router = useRouter()
  const btn = "ds-press inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-2 hover:bg-neutral-soft hover:text-ink disabled:opacity-50"
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" disabled={pending} className={btn}
        title={isActive ? "Скрыть от учеников" : "Показывать ученикам"} aria-label={isActive ? "Скрыть от учеников" : "Показывать ученикам"}
        onClick={() => start(async () => {
          const res = await setSchoolLessonActive(id, !isActive)
          if (!res.success) toast.error(res.error ?? "Ошибка"); else router.refresh()
        })}>
        {isActive ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      </button>
      <Link href={`/teacher/kids/school/${id}`} className={btn} title="Редактировать" aria-label="Редактировать"><Pencil className="h-4 w-4" /></Link>
      <Link href={`/teacher/kids/school/${id}/play`} className={cn(btn, "w-auto px-3 text-xs font-medium")} title="Пройти как ученик">▶ Пройти</Link>
    </div>
  )
}

/* ---------- Editor ---------- */

interface Initial {
  id?: string
  title: string
  emoji: string
  grade: number
  bagrut: boolean
  track: BagrutTrack | null
  topicId: string | null
  topic: string
  sortOrder: number
  isActive: boolean
  content: SchoolContent
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="mt-4 rounded-panel border border-line p-5">
      <p className="text-sm font-medium text-ink">{title}</p>
      {hint && <p className="text-xs text-ink-2">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Remove({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="ds-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-2 hover:text-rose-700">
      <X className="h-4 w-4" />
    </button>
  )
}

function Add({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="ds-press mt-3 inline-flex h-9 items-center gap-2 rounded-full border border-line px-4 text-sm text-ink hover:bg-neutral-soft">
      <Plus className="h-4 w-4" /> {children}
    </button>
  )
}

const lines = (v: string) => v.split("\n").map((x) => x.trim()).filter(Boolean)
const emptyTask = (): SchoolTask => ({ question: "", he: "", options: ["", "", ""], answer: "", explain: "" })

/** Tasks with their options; the radio marks the right answer */
function TasksEditor({ tasks, onChange }: { tasks: SchoolTask[]; onChange: (t: SchoolTask[]) => void }) {
  const set = (i: number, v: Partial<SchoolTask>) => onChange(tasks.map((x, j) => (j === i ? { ...x, ...v } : x)))
  return (
    <>
      <ol className="space-y-3">
        {tasks.map((t, i) => (
          <li key={i} className="space-y-2 rounded-card bg-neutral-soft/50 p-3">
            <div className="flex items-start gap-2">
              <span className="mt-2 w-6 shrink-0 text-xs tabular-nums text-ink-3">{i + 1}.</span>
              <div className="grid flex-1 gap-2 sm:grid-cols-2">
                <input dir="auto" value={t.question} onChange={(e) => set(i, { question: e.target.value })} placeholder="Вопрос" className={field} />
                <input dir="rtl" value={t.he} onChange={(e) => set(i, { he: e.target.value })} placeholder="Предложение на иврите (если нужно)" className={he} />
              </div>
              <Remove onClick={() => onChange(tasks.filter((_, j) => j !== i))} label="Удалить задание" />
            </div>
            <div className="grid gap-2 ps-8 sm:grid-cols-2">
              {t.options.map((o, k) => (
                <label key={k} className="flex items-center gap-2">
                  <input type="radio" name={`answer-${i}-${tasks.length}`} checked={!!o && o === t.answer} onChange={() => set(i, { answer: o })}
                    className="h-4 w-4 accent-[#171717]" aria-label="Правильный ответ" />
                  <input dir="auto" value={o} placeholder={`Вариант ${k + 1}`} className={cn(field, "font-hebrew")}
                    onChange={(e) => {
                      const options = t.options.map((x, j) => (j === k ? e.target.value : x))
                      set(i, { options, answer: t.answer === o ? e.target.value : t.answer })
                    }} />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 ps-8">
              {t.options.length < 4 && <button type="button" onClick={() => set(i, { options: [...t.options, ""] })} className="text-xs text-ink-2 underline">+ вариант</button>}
              {t.options.length > 2 && <button type="button" onClick={() => set(i, { options: t.options.slice(0, -1), answer: t.answer === t.options[t.options.length - 1] ? "" : t.answer })} className="text-xs text-ink-2 underline">− вариант</button>}
              {!t.answer && <span className="text-xs text-rose-700">отметьте правильный ответ</span>}
            </div>
            <input value={t.explain} onChange={(e) => set(i, { explain: e.target.value })} placeholder="Почему так (видно ученику после ответа)" className={cn(field, "ms-8 w-[calc(100%-2rem)]")} />
          </li>
        ))}
      </ol>
      <Add onClick={() => onChange([...tasks, emptyTask()])}>Задание</Add>
    </>
  )
}

export function SchoolLessonEditor({ initial }: { initial: Initial }) {
  const router = useRouter()
  const [title, setTitle] = useState(initial.title)
  const [emoji, setEmoji] = useState(initial.emoji)
  // "bagrut" or a grade number as text
  const [level, setLevel] = useState(initial.bagrut ? "bagrut" : String(initial.grade))
  const [track, setTrack] = useState<string>(initial.track ?? "")
  const [topicId, setTopicId] = useState(initial.topicId ?? "")
  const [topic, setTopic] = useState(initial.topic)
  const [wishes, setWishes] = useState("")
  const [sortOrder, setSortOrder] = useState(initial.sortOrder)
  const [isActive, setIsActive] = useState(initial.isActive)
  const [c, setC] = useState<SchoolContent>(initial.content)
  // Kept as typed, so an empty new line survives until the next rule is written
  const [pointsText, setPointsText] = useState(initial.content.points.join("\n"))
  const [tipsText, setTipsText] = useState(initial.content.writing.tips.join("\n"))
  const [generating, startGenerate] = useTransition()
  const [saving, startSave] = useTransition()

  const bagrut = level === "bagrut"
  const grade = bagrut ? 12 : Number(level) || 1
  const topics = bagrut ? bagrutTopicsFor(track === "syntax" || track === "forms" ? track : null) : GRADE_TOPICS[grade] ?? []
  const patch = <K extends keyof SchoolContent>(key: K, value: SchoolContent[K]) => setC((prev) => ({ ...prev, [key]: value }))

  function chooseTopic(id: string) {
    setTopicId(id)
    const hit = topics.find((x) => x.id === id)
    if (hit) setTopic(hit.title)
  }

  function generate() {
    if (!topic.trim()) { toast.error("Выберите тему из программы или напишите свою"); return }
    if ((c.intro || c.tasks.length) && !confirm("Заменить всё содержимое урока уроком от ИИ?")) return
    startGenerate(async () => {
      const res = await generateSchoolLessonDraft({ grade, bagrut, track: track || null, topicId: topicId || null, topic, wishes })
      if (!res.success) { toast.error(res.error); return }
      setC(res.data.content)
      setPointsText(res.data.content.points.join("\n"))
      setTipsText(res.data.content.writing.tips.join("\n"))
      setTitle(res.data.title)
      if (!emoji.trim() || emoji === "📘") setEmoji(res.data.emoji)
      toast.success("Урок готов — проверьте иврит и сохраните")
    })
  }

  function save() {
    startSave(async () => {
      const res = await saveSchoolLesson({
        id: initial.id, title, emoji, grade, bagrut, track: bagrut ? track || null : null, topicId: topicId || null, topic, sortOrder, isActive,
        content: { ...c, points: lines(pointsText), writing: { ...c.writing, tips: lines(tipsText) } },
      })
      if (!res.success) { toast.error(res.error); return }
      toast.success("Урок сохранён")
      router.push("/teacher/kids")
      router.refresh()
    })
  }

  function remove() {
    if (!initial.id || !confirm("Удалить урок вместе с результатами учеников? Это нельзя отменить. Чтобы просто убрать урок, скройте его.")) return
    startSave(async () => {
      const res = await deleteSchoolLesson(initial.id!)
      if (!res.success) { toast.error(res.error ?? "Ошибка"); return }
      router.push("/teacher/kids")
      router.refresh()
    })
  }

  return (
    <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8 sm:py-8">
      <Link href="/teacher/kids" className="ds-press inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink hover:bg-neutral-soft">
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> Детские уроки
      </Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-h3 font-normal tracking-[-0.035em] text-ink">{initial.id ? "Урок по школьной программе" : "Новый урок по школьной программе"}</h1>
          <p className="text-sm text-ink-2">Объяснение по-русски → примеры → задания с проверкой → текст с вопросами → письменное задание.</p>
        </div>
        {initial.id && (
          <button type="button" onClick={remove} disabled={saving} className="ds-press inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-rose-700 hover:bg-rose-50">
            <Trash2 className="h-4 w-4" /> Удалить
          </button>
        )}
      </div>

      <section className="mt-6 grid gap-4 rounded-panel border border-line p-5 sm:grid-cols-2">
        <label className="space-y-1.5"><span className="text-sm font-medium text-ink">Для кого</span>
          <select value={level} onChange={(e) => { setLevel(e.target.value); setTopicId("") }} className={field}>
            {GRADE_LETTERS.map((l, i) => <option key={l} value={i + 1}>{i + 1} класс ({l})</option>)}
            <option value="bagrut">Багрут по ивриту (שאלון 281)</option>
          </select></label>
        {bagrut ? (
          <label className="space-y-1.5"><span className="text-sm font-medium text-ink">Система в части «לשון»</span>
            <select value={track} onChange={(e) => { setTrack(e.target.value); setTopicId("") }} className={field}>
              <option value="">Для всех (общая часть экзамена)</option>
              <option value="syntax">{BAGRUT_TRACKS.syntax.he} — синтаксис</option>
              <option value="forms">{BAGRUT_TRACKS.forms.he} — морфология</option>
            </select></label>
        ) : <div className="hidden sm:block" />}
        <label className="space-y-1.5"><span className="text-sm font-medium text-ink">Тема по программе</span>
          <select value={topicId} onChange={(e) => chooseTopic(e.target.value)} className={field}>
            <option value="">— своя тема —</option>
            {topics.map((x) => <option key={x.id} value={x.id}>{x.title} · {x.he}</option>)}
          </select></label>
        <label className="space-y-1.5"><span className="text-sm font-medium text-ink">Тема урока</span>
          <input value={topic} onChange={(e) => { setTopic(e.target.value); setTopicId("") }} placeholder="Например: биньян פיעל" className={field} /></label>
        <label className="space-y-1.5 sm:col-span-2"><span className="text-sm font-medium text-ink">Пожелания для ИИ (необязательно)</span>
          <input value={wishes} onChange={(e) => setWishes(e.target.value)} placeholder="Например: больше заданий на גזרת ל״י, текст про спорт" className={field} /></label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="button" onClick={generate} disabled={generating}
            className="ds-press inline-flex h-10 items-center gap-2 rounded-full bg-lavgray px-5 text-sm font-medium text-ink hover:brightness-95 disabled:opacity-60">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {generating ? "ИИ готовит урок… (1–3 минуты)" : "Создать урок с ИИ"}
          </button>
          <span className="text-xs text-ink-2">ИИ напишет объяснение, 12 заданий, текст с вопросами и письменное задание. Всё можно поправить ниже.</span>
        </div>
      </section>

      <section className="mt-4 grid gap-4 rounded-panel border border-line p-5 sm:grid-cols-[80px_1fr_100px]">
        <label className="space-y-1.5"><span className="text-sm font-medium text-ink">Значок</span>
          <input value={emoji} onChange={(e) => setEmoji(e.target.value)} className={cn(field, "text-center text-[24px]")} aria-label="Эмодзи урока" /></label>
        <label className="space-y-1.5"><span className="text-sm font-medium text-ink">Название</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Корень и семья слов" className={field} /></label>
        <label className="space-y-1.5"><span className="text-sm font-medium text-ink">Порядок</span>
          <input type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(parseInt(e.target.value) || 0)} className={field} /></label>
      </section>

      <Section title="Объяснение" hint="По-русски, школьные термины на иврите в скобках.">
        <textarea aria-label="Объяснение" value={c.intro} onChange={(e) => patch("intro", e.target.value)} rows={6} className={field} />
        <p className="mt-3 text-xs font-medium text-ink-2">Запомни (каждое правило с новой строки)</p>
        <textarea aria-label="Запомни" dir="auto" value={pointsText} onChange={(e) => setPointsText(e.target.value)} rows={4} className={field} />
      </Section>

      <Section title="Примеры">
        <ol className="space-y-2">
          {c.examples.map((e, i) => (
            <li key={i} className="grid gap-2 rounded-card bg-neutral-soft/50 p-2.5 sm:grid-cols-[1.3fr_1fr_1fr_auto]">
              <input dir="rtl" value={e.he} onChange={(ev) => patch("examples", c.examples.map((x, j) => (j === i ? { ...x, he: ev.target.value } : x)))} placeholder="Пример на иврите" className={he} />
              <input value={e.ru} onChange={(ev) => patch("examples", c.examples.map((x, j) => (j === i ? { ...x, ru: ev.target.value } : x)))} placeholder="Перевод" className={field} />
              <input value={e.note} onChange={(ev) => patch("examples", c.examples.map((x, j) => (j === i ? { ...x, note: ev.target.value } : x)))} placeholder="На что обратить внимание" className={field} />
              <Remove onClick={() => patch("examples", c.examples.filter((_, j) => j !== i))} label="Удалить пример" />
            </li>
          ))}
        </ol>
        <Add onClick={() => patch("examples", [...c.examples, { he: "", ru: "", note: "" }])}>Пример</Add>
      </Section>

      <Section title={`Задания (${c.tasks.length})`} hint="Ученик выбирает ответ и сразу видит, верно ли, и объяснение.">
        <TasksEditor tasks={c.tasks} onChange={(tasks) => patch("tasks", tasks)} />
      </Section>

      <Section title="Текст с вопросами" hint="Если текст пустой, этой части в уроке не будет.">
        <input dir="rtl" value={c.reading.title} onChange={(e) => patch("reading", { ...c.reading, title: e.target.value })} placeholder="Заголовок текста" className={he} />
        <textarea dir="rtl" value={c.reading.text} onChange={(e) => patch("reading", { ...c.reading, text: e.target.value })} rows={8} placeholder="Текст на иврите" className={cn(he, "mt-2 leading-loose")} />
        <p className="mt-4 text-xs font-medium text-ink-2">Вопросы к тексту</p>
        <div className="mt-2"><TasksEditor tasks={c.reading.questions} onChange={(questions) => patch("reading", { ...c.reading, questions })} /></div>
      </Section>

      <Section title="Письменное задание" hint="Ученик пишет в тетради и показывает вам. Если пусто — задания нет.">
        <textarea aria-label="Письменное задание" dir="auto" value={c.writing.task} onChange={(e) => patch("writing", { ...c.writing, task: e.target.value })} rows={4} className={field} />
        <p className="mt-3 text-xs font-medium text-ink-2">Подсказки (каждая с новой строки)</p>
        <textarea aria-label="Подсказки" dir="auto" value={tipsText} onChange={(e) => setTipsText(e.target.value)} rows={3} className={field} />
      </Section>

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button type="button" onClick={save} disabled={saving || generating}
          className="ds-press inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-medium text-white hover:bg-ink-hover disabled:opacity-60">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Сохранить урок
        </button>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-[#171717]" />
          Показывать ученикам
        </label>
      </div>
    </div>
  )
}
