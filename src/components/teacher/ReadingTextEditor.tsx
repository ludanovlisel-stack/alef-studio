"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Loader2, Plus, Sparkles, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { cn, getLevelLabel, HEBREW_LEVELS } from "@/lib/utils"
import type { ReadingQuestion, ReadingSentence } from "@/lib/reading"
import { deleteReadingText, generateReadingDraft, saveReadingText } from "@/server/actions/reading"

interface Initial {
  id?: string
  level: string
  title: string
  topic: string
  sentences: ReadingSentence[]
  questions: ReadingQuestion[]
  isActive: boolean
}

const BACK = "/teacher/practice?section=reading"
const field = "w-full rounded-[14px] border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink-3"
const emptySentence = (): ReadingSentence => ({ he: "", translit: "", ru: "" })
const emptyQuestion = (): ReadingQuestion => ({ question: "", options: ["", "", ""], answer: "" })

export function ReadingTextEditor({ initial }: { initial: Initial }) {
  const router = useRouter()
  const [level, setLevel] = useState(initial.level)
  const [title, setTitle] = useState(initial.title)
  const [topic, setTopic] = useState(initial.topic)
  const [sentences, setSentences] = useState<ReadingSentence[]>(initial.sentences.length ? initial.sentences : [emptySentence()])
  const [questions, setQuestions] = useState<ReadingQuestion[]>(initial.questions)
  const [isActive, setIsActive] = useState(initial.isActive)
  const [aiMade, setAiMade] = useState(false)
  const [generating, startGenerate] = useTransition()
  const [saving, startSave] = useTransition()

  function generate() {
    if (!topic.trim()) { toast.error("Сначала напишите тему текста"); return }
    const hasText = sentences.some((s) => s.he.trim())
    if (hasText && !confirm("Заменить текущий текст и вопросы новым текстом от ИИ?")) return
    startGenerate(async () => {
      const res = await generateReadingDraft(level, topic)
      if (!res.success) { toast.error(res.error); return }
      setTitle(res.data.title)
      setSentences(res.data.sentences)
      setQuestions(res.data.questions)
      setAiMade(true)
      toast.success("Текст готов — проверьте его и сохраните")
    })
  }

  function save() {
    startSave(async () => {
      const res = await saveReadingText({ id: initial.id, level: level as never, title, topic, sentences, questions, isActive, isAiGenerated: aiMade })
      if (!res.success) { toast.error(res.error); return }
      if (res.data.droppedQuestions > 0) {
        toast.warning(`Вопросов без правильного ответа не сохранено: ${res.data.droppedQuestions}`)
      } else toast.success("Текст сохранён")
      router.push(BACK)
      router.refresh()
    })
  }

  function remove() {
    if (!initial.id || !confirm("Удалить текст? Его нельзя будет восстановить. Чтобы убрать текст у учеников, можно просто скрыть его.")) return
    startSave(async () => {
      const res = await deleteReadingText(initial.id!)
      if (!res.success) { toast.error(res.error ?? "Ошибка"); return }
      toast.success("Текст удалён")
      router.push(BACK)
      router.refresh()
    })
  }

  const setSentence = (i: number, patch: Partial<ReadingSentence>) =>
    setSentences((list) => list.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const setQuestion = (i: number, patch: Partial<ReadingQuestion>) =>
    setQuestions((list) => list.map((q, j) => (j === i ? { ...q, ...patch } : q)))

  return (
    <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8 sm:py-8">
      <Link href={BACK} className="ds-press inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink hover:bg-neutral-soft">
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> Практика учеников
      </Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-[28px] font-normal tracking-[-0.035em] text-ink">{initial.id ? "Текст для чтения" : "Новый текст для чтения"}</h1>
        {initial.id && (
          <button type="button" onClick={remove} disabled={saving} className="ds-press inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-rose-700 hover:bg-rose-50">
            <Trash2 className="h-4 w-4" /> Удалить
          </button>
        )}
      </div>

      {/* ---------- Level, topic, AI ---------- */}
      <section className="mt-6 grid gap-4 rounded-[24px] border border-line p-5 sm:grid-cols-[180px_1fr]">
        <label className="space-y-1.5">
          <span className="text-sm font-medium text-ink">Уровень</span>
          <select value={level} onChange={(e) => setLevel(e.target.value)} className={field}>
            {HEBREW_LEVELS.map((l) => <option key={l} value={l}>{getLevelLabel(l, "ru")}</option>)}
          </select>
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-medium text-ink">Тема</span>
          <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Например: «Утро в Тель-Авиве»" className={field} />
        </label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button
            type="button"
            onClick={generate}
            disabled={generating}
            className="ds-press inline-flex h-10 items-center gap-2 rounded-full bg-lavgray px-5 text-sm font-medium text-ink hover:brightness-95 disabled:opacity-60"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {generating ? "ИИ пишет текст… (до минуты)" : "Написать текст с ИИ"}
          </button>
          <span className="text-xs text-ink-2">ИИ напишет текст под уровень и вопросы к нему. Потом всё можно поправить вручную.</span>
        </div>
      </section>

      {/* ---------- Text ---------- */}
      <section className="mt-4 rounded-[24px] border border-line p-5">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-ink">Название (видят ученики)</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={field} />
        </label>

        <p className="mt-5 text-sm font-medium text-ink">Текст — по одному предложению</p>
        <p className="text-xs text-ink-2">Ученик нажимает на предложение и видит чтение и перевод.</p>
        <ol className="mt-3 space-y-3">
          {sentences.map((s, i) => (
            <li key={i} className="grid gap-2 rounded-[18px] bg-neutral-soft/50 p-3 sm:grid-cols-[1fr_auto]">
              <div className="grid gap-2">
                <input dir="rtl" value={s.he} onChange={(e) => setSentence(i, { he: e.target.value })} placeholder="Предложение на иврите" className={cn(field, "font-hebrew text-lg")} />
                <div className="grid gap-2 sm:grid-cols-2">
                  <input value={s.translit} onChange={(e) => setSentence(i, { translit: e.target.value })} placeholder="Чтение русскими буквами" className={field} />
                  <input value={s.ru} onChange={(e) => setSentence(i, { ru: e.target.value })} placeholder="Перевод" className={field} />
                </div>
              </div>
              <button type="button" onClick={() => setSentences((l) => l.filter((_, j) => j !== i))} aria-label="Удалить предложение"
                className="ds-press inline-flex h-9 w-9 items-center justify-center self-start rounded-full text-ink-2 hover:bg-surface hover:text-rose-700">
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ol>
        <button type="button" onClick={() => setSentences((l) => [...l, emptySentence()])}
          className="ds-press mt-3 inline-flex h-9 items-center gap-2 rounded-full border border-line px-4 text-sm text-ink hover:bg-neutral-soft">
          <Plus className="h-4 w-4" /> Предложение
        </button>
      </section>

      {/* ---------- Questions ---------- */}
      <section className="mt-4 rounded-[24px] border border-line p-5">
        <p className="text-sm font-medium text-ink">Вопросы на понимание</p>
        <p className="text-xs text-ink-2">Отметьте кружком правильный вариант. Варианты у ученика перемешиваются.</p>
        <ol className="mt-3 space-y-3">
          {questions.map((q, i) => (
            <li key={i} className="rounded-[18px] bg-neutral-soft/50 p-3">
              <div className="flex gap-2">
                <input value={q.question} onChange={(e) => setQuestion(i, { question: e.target.value })} placeholder={`Вопрос ${i + 1}`} className={field} />
                <button type="button" onClick={() => setQuestions((l) => l.filter((_, j) => j !== i))} aria-label="Удалить вопрос"
                  className="ds-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-surface hover:text-rose-700">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2 space-y-2 ps-1">
                {q.options.map((opt, k) => (
                  <div key={k} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`q-${i}`}
                      checked={!!opt && q.answer === opt}
                      onChange={() => setQuestion(i, { answer: opt })}
                      aria-label="Правильный ответ"
                      className="h-4 w-4 accent-[#171717]"
                    />
                    <input
                      value={opt}
                      onChange={(e) => {
                        const options = q.options.map((o, m) => (m === k ? e.target.value : o))
                        setQuestion(i, { options, answer: q.answer === opt ? e.target.value : q.answer })
                      }}
                      placeholder={`Вариант ${k + 1}`}
                      className={field}
                    />
                    {q.options.length > 2 && (
                      <button type="button" aria-label="Удалить вариант"
                        onClick={() => setQuestion(i, { options: q.options.filter((_, m) => m !== k), answer: q.answer === opt ? "" : q.answer })}
                        className="ds-press inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-3 hover:text-rose-700">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                {q.options.length < 5 && (
                  <button type="button" onClick={() => setQuestion(i, { options: [...q.options, ""] })} className="text-xs font-medium text-ink-2 hover:text-ink">
                    + вариант
                  </button>
                )}
              </div>
            </li>
          ))}
        </ol>
        <button type="button" onClick={() => setQuestions((l) => [...l, emptyQuestion()])}
          className="ds-press mt-3 inline-flex h-9 items-center gap-2 rounded-full border border-line px-4 text-sm text-ink hover:bg-neutral-soft">
          <Plus className="h-4 w-4" /> Вопрос
        </button>
      </section>

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button type="button" onClick={save} disabled={saving || generating}
          className="ds-press inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-medium text-white hover:bg-ink-hover disabled:opacity-60">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Сохранить текст
        </button>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-[#171717]" />
          Показывать ученикам
        </label>
      </div>
    </div>
  )
}
