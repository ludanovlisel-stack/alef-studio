"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, CheckCircle2, RotateCcw } from "lucide-react"
import ExerciseEngine from "@/components/exercise/ExerciseEngine"
import { nikud } from "@/components/ui/nikud-text"
import { cn, getLevelLabel } from "@/lib/utils"
import type { ReadingSentence } from "@/lib/reading"
import type { ExerciseData } from "@/types/exercise"

interface Props {
  title: string
  level: string
  sentences: ReadingSentence[]
  questions: ExerciseData[]
}

// Vowel points and cantillation; the maqaf (05BE) and sof pasuq (05C3) stay
const NIKUD_RE = /[֑-ֽֿ-ׂׄ-ׇ]/g
const HAS_NIKUD = /[֑-ֽֿ-ׂׄ-ׇ]/

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "ds-press inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium transition-colors",
        on ? "border-ink bg-ink text-white" : "border-line text-ink hover:bg-neutral-soft",
      )}
    >
      {children}
    </button>
  )
}

export function ReadingReader({ title, level, sentences, questions }: Props) {
  const [vowels, setVowels] = useState(true)
  const [showTranslit, setShowTranslit] = useState(false)
  const [showRu, setShowRu] = useState(false)
  const [opened, setOpened] = useState<Set<number>>(new Set())
  const [mode, setMode] = useState<"read" | "quiz">("read")
  const [round, setRound] = useState(0)

  const hasVowels = sentences.some((s) => HAS_NIKUD.test(s.he))
  const hasTranslit = sentences.some((s) => s.translit)
  const toggleSentence = (i: number) =>
    setOpened((prev) => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })

  return (
    <div className="mx-auto max-w-3xl px-5 py-6 sm:px-8 sm:py-8">
      <div className="flex items-center justify-between gap-3">
        <Link href="/student/practice/reading" className="ds-press inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink hover:bg-neutral-soft">
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> Все тексты
        </Link>
        <span className="rounded-full bg-yellow-50 px-3 py-1 text-xs font-medium text-amber-800">{getLevelLabel(level, "ru")}</span>
      </div>

      <h1 className="mt-5 text-[28px] font-normal tracking-[-0.035em] text-ink">📖 {title}</h1>

      {mode === "read" ? (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            {hasVowels && <Toggle on={vowels} onClick={() => setVowels((v) => !v)}>Огласовки</Toggle>}
            {hasTranslit && <Toggle on={showTranslit} onClick={() => setShowTranslit((v) => !v)}>Чтение</Toggle>}
            <Toggle on={showRu} onClick={() => setShowRu((v) => !v)}>Перевод</Toggle>
          </div>
          <p className="mt-2 text-xs text-ink-2">Нажмите на предложение, чтобы увидеть его чтение и перевод.</p>

          <article className="mt-5 space-y-2 rounded-[24px] bg-yellow-50/70 p-4 sm:p-6">
            {sentences.map((s, i) => {
              const open = opened.has(i)
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => toggleSentence(i)}
                  aria-expanded={open}
                  className={cn(
                    "block w-full rounded-[16px] px-3 py-2 text-start transition-colors",
                    open ? "bg-white" : "hover:bg-white/60",
                  )}
                >
                  <span className="font-hebrew block text-[24px] leading-[1.9] text-ink" dir="rtl">
                    {nikud(vowels ? s.he : s.he.replace(NIKUD_RE, ""))}
                  </span>
                  {(showTranslit || open) && s.translit && <span className="block text-sm italic text-ink-2">{s.translit}</span>}
                  {(showRu || open) && s.ru && <span className="block text-[15px] text-ink">{s.ru}</span>}
                </button>
              )
            })}
          </article>

          {questions.length > 0 && (
            <button
              type="button"
              onClick={() => setMode("quiz")}
              className="ds-press mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-medium text-white hover:bg-ink-hover"
            >
              <CheckCircle2 className="h-4 w-4" /> Проверить понимание · {questions.length} вопр.
            </button>
          )}
        </>
      ) : (
        <Quiz key={round} questions={questions} onReread={() => setMode("read")} onRetry={() => setRound((r) => r + 1)} />
      )}
    </div>
  )
}

function Quiz({ questions, onReread, onRetry }: { questions: ExerciseData[]; onReread: () => void; onRetry: () => void }) {
  const [idx, setIdx] = useState(0)
  const [results, setResults] = useState<Record<number, boolean>>({})
  const [finished, setFinished] = useState(false)
  const correct = Object.values(results).filter(Boolean).length
  const isLast = idx === questions.length - 1

  if (finished) {
    return (
      <div className="mt-6 flex flex-col items-center rounded-[24px] bg-neutral-soft/60 px-6 py-10 text-center">
        <span className="text-[44px] leading-none" aria-hidden="true">{correct === questions.length ? "🎉" : "📖"}</span>
        <h2 className="mt-4 text-[24px] font-normal tracking-[-0.03em] text-ink">Верно {correct} из {questions.length}</h2>
        <p className="mt-1 text-sm text-ink-2">
          {correct === questions.length ? "Вы всё поняли!" : "Перечитайте текст — ответы в нём."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={onReread} className="ds-press inline-flex h-11 items-center rounded-full border border-line px-6 text-sm font-medium text-ink hover:bg-surface">
            Перечитать текст
          </button>
          <button type="button" onClick={onRetry} className="ds-press inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-medium text-white hover:bg-ink-hover">
            <RotateCcw className="h-4 w-4" /> Ответить ещё раз
          </button>
          <Link href="/student/practice/reading" className="ds-press inline-flex h-11 items-center rounded-full border border-line px-6 text-sm font-medium text-ink hover:bg-surface">
            Другой текст
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mt-5">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onReread} className="text-sm font-medium text-ink-2 underline underline-offset-2 hover:text-ink">
          ← К тексту
        </button>
        <div className="flex flex-1 gap-1" aria-hidden="true">
          {questions.map((_, i) => (
            <div key={i} className={cn(
              "h-1.5 flex-1 rounded-full",
              i in results ? (results[i] ? "bg-emerald-500" : "bg-rose-400") : i === idx ? "bg-ink-3" : "bg-neutral-soft",
            )} />
          ))}
        </div>
        <span className="text-xs font-medium tabular-nums text-ink-2">{idx + 1} / {questions.length}</span>
      </div>
      <div className="mt-4">
        <ExerciseEngine
          key={questions[idx].id}
          exercise={questions[idx]}
          localCheck
          onComplete={(r) => setResults((prev) => ({ ...prev, [idx]: r.isCorrect }))}
          showNext={!isLast}
          onNext={() => setIdx((i) => i + 1)}
        />
      </div>
      {isLast && idx in results && (
        <button type="button" onClick={() => setFinished(true)}
          className="ds-press mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-medium text-white hover:bg-ink-hover">
          <CheckCircle2 className="h-4 w-4" /> Посмотреть результат
        </button>
      )}
    </div>
  )
}
