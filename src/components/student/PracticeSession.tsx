"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, CheckCircle2, Loader2, RotateCcw } from "lucide-react"
import ExerciseEngine from "@/components/exercise/ExerciseEngine"
import { EmptyState } from "@/components/ds"
import { PRACTICE_META, type PracticeSection } from "@/lib/practice"
import type { ExerciseData } from "@/types/exercise"
import { cn } from "@/lib/utils"

interface Props {
  section: PracticeSection
  tasks: ExerciseData[]
}

export function PracticeSession({ section, tasks }: Props) {
  const router = useRouter()
  const meta = PRACTICE_META[section]
  const [idx, setIdx] = useState(0)
  const [results, setResults] = useState<Record<number, boolean>>({})
  const [finished, setFinished] = useState(false)
  const [refreshing, startRefresh] = useTransition()

  const answered = Object.keys(results).length
  const correct = Object.values(results).filter(Boolean).length
  const current = tasks[idx]
  const isLast = idx === tasks.length - 1

  return (
    <div className="mx-auto flex max-w-3xl flex-col px-5 py-6 sm:px-8 sm:py-8">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/student/practice"
          className="ds-press inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink hover:bg-neutral-soft"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> Все разделы
        </Link>
        <span className="font-hebrew text-sm text-ink-2" dir="rtl">{meta.he}</span>
      </div>

      <h1 className="mt-5 flex items-center gap-3 text-[28px] font-normal tracking-[-0.035em] text-ink">
        <span aria-hidden="true">{meta.emoji}</span> {meta.title}
      </h1>
      <p className="mt-1 text-sm text-ink-2">{meta.hint}</p>

      {tasks.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={CheckCircle2}
            title="Пока нет заданий"
            text={section === "grammar"
              ? "Грамматические задания появятся, когда в ваших уроках будут упражнения на правила."
              : "Задания появятся после первых уроков: они собираются из ваших слов и фраз."}
          />
        </div>
      ) : finished ? (
        <div className="mt-8 flex flex-col items-center rounded-[24px] bg-neutral-soft/60 px-6 py-10 text-center">
          <span className="text-[44px] leading-none" aria-hidden="true">{correct === tasks.length ? "🎉" : correct >= tasks.length / 2 ? "👍" : "💪"}</span>
          <h2 className="mt-4 text-[24px] font-normal tracking-[-0.03em] text-ink">Верно {correct} из {tasks.length}</h2>
          <p className="mt-1 text-sm text-ink-2">
            {correct === tasks.length ? "Отлично, без единой ошибки!" : "Попробуйте ещё раз: задания будут другими."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => startRefresh(() => router.refresh())}
              disabled={refreshing}
              className="ds-press inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-medium text-white hover:bg-ink-hover disabled:opacity-60"
            >
              {refreshing
                ? <><Loader2 className="h-4 w-4 animate-spin" /> Собираю новые задания…</>
                : <><RotateCcw className="h-4 w-4" /> Ещё раз</>}
            </button>
            <Link href="/student/practice" className="ds-press inline-flex h-11 items-center rounded-full border border-line px-6 text-sm font-medium text-ink hover:bg-surface">
              Другой раздел
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-6 flex items-center gap-3">
            <div className="flex flex-1 gap-1" aria-hidden="true">
              {tasks.map((_, i) => (
                <div
                  key={i}
                  className={cn(
                    "h-1.5 flex-1 rounded-full transition-colors",
                    i in results ? (results[i] ? "bg-emerald-500" : "bg-rose-400") : i === idx ? "bg-ink-3" : "bg-neutral-soft",
                  )}
                />
              ))}
            </div>
            <span className="text-xs font-medium tabular-nums text-ink-2">{idx + 1} / {tasks.length}</span>
          </div>

          <div className="mt-4">
            <ExerciseEngine
              key={current.id}
              exercise={current}
              localCheck
              onComplete={(r) => setResults((prev) => ({ ...prev, [idx]: r.isCorrect }))}
              showNext={!isLast}
              onNext={() => setIdx((i) => i + 1)}
            />
          </div>

          {isLast && idx in results && (
            <button
              type="button"
              onClick={() => setFinished(true)}
              className="ds-press mt-4 inline-flex h-11 items-center justify-center gap-2 self-start rounded-full bg-ink px-6 text-sm font-medium text-white hover:bg-ink-hover"
            >
              <CheckCircle2 className="h-4 w-4" /> Посмотреть результат ({answered}/{tasks.length})
            </button>
          )}
        </>
      )}
    </div>
  )
}
