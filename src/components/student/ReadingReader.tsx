"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, BookOpenText, CheckCircle2, RotateCcw, Trophy } from "lucide-react"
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
        "inline-flex h-9 items-center rounded-full px-4 text-sm font-medium transition-colors",
        on ? "lx-btn-sand font-semibold" : "lx-btn-ghost",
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
        <Link href="/student/practice/reading" className="lx-btn-ghost inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium">
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> Все тексты
        </Link>
        <span className="rounded-full border border-[rgba(246,230,204,0.25)] px-3 py-1 text-xs font-semibold text-lx-cream">{getLevelLabel(level, "ru")}</span>
      </div>

      <h1 className="mt-5 flex items-center gap-3 text-[34px] leading-tight text-lx-text sm:text-[40px]">
        <BookOpenText className="h-8 w-8 shrink-0 text-lx-sand" strokeWidth={1.4} aria-hidden="true" /> {title}
      </h1>

      {mode === "read" ? (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            {hasVowels && <Toggle on={vowels} onClick={() => setVowels((v) => !v)}>Огласовки</Toggle>}
            {hasTranslit && <Toggle on={showTranslit} onClick={() => setShowTranslit((v) => !v)}>Чтение</Toggle>}
            <Toggle on={showRu} onClick={() => setShowRu((v) => !v)}>Перевод</Toggle>
          </div>
          <p className="mt-2 text-xs text-lx-muted">Нажмите на предложение, чтобы увидеть его чтение и перевод.</p>

          <article className="lx-glass lx-rim mt-5 space-y-1.5 p-4 sm:p-6">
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
                    open ? "bg-[rgba(246,230,204,0.07)] shadow-[inset_0_0_0_1px_rgba(246,230,204,0.22)]" : "hover:bg-[rgba(246,230,204,0.05)]",
                  )}
                >
                  <span className="font-hebrew block text-[26px] leading-[1.9] text-lx-text" dir="rtl">
                    {nikud(vowels ? s.he : s.he.replace(NIKUD_RE, ""))}
                  </span>
                  {(showTranslit || open) && s.translit && <span className="block text-sm italic text-lx-muted">{s.translit}</span>}
                  {(showRu || open) && s.ru && <span className="block text-[15px] text-lx-cream">{s.ru}</span>}
                </button>
              )
            })}
          </article>

          {questions.length > 0 && (
            <button
              type="button"
              onClick={() => setMode("quiz")}
              data-paw=""
              className="lx-btn-sand mt-5 inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold"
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
      <div className="lx-glass lx-rim mt-6 flex flex-col items-center px-6 py-10 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-full border border-[rgba(246,230,204,0.4)] bg-[radial-gradient(circle_at_35%_30%,rgba(249,220,174,0.35),rgba(16,73,75,0.6))] shadow-[0_0_34px_rgba(223,189,145,0.35)]" aria-hidden="true">
          {correct === questions.length ? <Trophy className="h-9 w-9 text-lx-sand" strokeWidth={1.4} /> : <BookOpenText className="h-9 w-9 text-lx-sand" strokeWidth={1.4} />}
        </span>
        <h2 className="mt-4 text-[34px] text-lx-text">Верно {correct} из {questions.length}</h2>
        <p className="mt-1 text-sm text-lx-muted">
          {correct === questions.length ? "Вы всё поняли!" : "Перечитайте текст — ответы в нём."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={onReread} className="lx-btn-ghost inline-flex h-11 items-center rounded-full px-6 text-sm font-medium">
            Перечитать текст
          </button>
          <button type="button" onClick={onRetry} className="lx-btn-sand inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold">
            <RotateCcw className="h-4 w-4" /> Ответить ещё раз
          </button>
          <Link href="/student/practice/reading" className="lx-btn-ghost inline-flex h-11 items-center rounded-full px-6 text-sm font-medium">
            Другой текст
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="lx-glass lx-rim mt-5 p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onReread} className="text-sm font-medium text-lx-cream underline underline-offset-2 hover:text-lx-text">
          ← К тексту
        </button>
        <div className="flex flex-1 gap-1" aria-hidden="true">
          {questions.map((_, i) => (
            <div key={i} className={cn(
              "h-1.5 flex-1 rounded-full",
              i in results ? (results[i] ? "bg-lx-glow" : "bg-lx-coral") : i === idx ? "bg-lx-sand" : "bg-[rgba(246,230,204,0.12)]",
            )} />
          ))}
        </div>
        <span className="text-xs font-semibold tabular-nums text-lx-cream">{idx + 1} / {questions.length}</span>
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
          className="lx-btn-sand mt-4 inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold">
          <CheckCircle2 className="h-4 w-4" /> Посмотреть результат
        </button>
      )}
    </div>
  )
}
