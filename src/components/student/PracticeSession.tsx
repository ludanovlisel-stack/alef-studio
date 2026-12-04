"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, CheckCircle2, Loader2, RotateCcw, Trophy } from "lucide-react"
import ExerciseEngine from "@/components/exercise/ExerciseEngine"
import { EmptyState } from "@/components/ds"
import { PRACTICE_META, type PracticeSection } from "@/lib/practice"
import type { ExerciseData } from "@/types/exercise"
import { cn } from "@/lib/utils"
import { PRACTICE_ICON } from "./PracticeTiles"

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

  const Icon = PRACTICE_ICON[section]
  const pct = tasks.length ? Math.round((answered / tasks.length) * 100) : 0

  return (
    <div className="mx-auto flex max-w-4xl flex-col px-5 py-6 sm:px-8 sm:py-8">
      <div className="flex items-center justify-between gap-3">
        <Link href="/student/practice" className="lx-btn-ghost inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium">
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> Все разделы
        </Link>
        <span className="font-hebrew text-[17px] text-lx-cream/80" dir="rtl">{meta.he}</span>
      </div>

      <header className="mt-5 flex items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.45)]">
          <Icon className="h-7 w-7 text-lx-sand drop-shadow-[0_0_8px_rgba(223,189,145,0.4)]" strokeWidth={1.4} />
        </span>
        <div className="min-w-0">
          <h1 className="text-[36px] leading-tight text-lx-text sm:text-[42px]">{meta.title}</h1>
          <p className="mt-1.5 text-sm text-lx-muted">{meta.hint}</p>
        </div>
      </header>

      {tasks.length === 0 ? (
        <div className="lx-glass lx-rim mt-8 p-6">
          <EmptyState
            icon={CheckCircle2}
            title="Пока нет заданий"
            text={section === "grammar"
              ? "Грамматические задания появятся, когда в ваших уроках будут упражнения на правила."
              : "Задания появятся после первых уроков: они собираются из ваших слов и фраз."}
          />
        </div>
      ) : finished ? (
        <div className="lx-glass lx-rim mt-8 flex flex-col items-center px-6 py-10 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full border border-[rgba(246,230,204,0.4)] bg-[radial-gradient(circle_at_35%_30%,rgba(249,220,174,0.35),rgba(16,73,75,0.6))] shadow-[0_0_34px_rgba(223,189,145,0.35)]">
            <Trophy className="h-9 w-9 text-lx-sand" strokeWidth={1.4} />
          </span>
          <h2 className="mt-4 text-[34px] text-lx-text">Верно {correct} из {tasks.length}</h2>
          <p className="mt-1 text-sm text-lx-muted">
            {correct === tasks.length ? "Отлично, без единой ошибки!" : "Попробуйте ещё раз: задания будут другими."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => startRefresh(() => router.refresh())}
              disabled={refreshing}
              className="lx-btn-sand inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold disabled:opacity-60"
            >
              {refreshing
                ? <><Loader2 className="h-4 w-4 animate-spin" /> Собираю новые задания…</>
                : <><RotateCcw className="h-4 w-4" /> Ещё раз</>}
            </button>
            <Link href="/student/practice" className="lx-btn-ghost inline-flex h-11 items-center rounded-full px-6 text-sm font-medium">
              Другой раздел
            </Link>
          </div>
        </div>
      ) : (
        <>
          <section className="lx-glass lx-rim mt-6 p-4 sm:p-6" aria-label="Задание">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex flex-1 gap-1" aria-hidden="true">
                {tasks.map((_, i) => (
                  <div
                    key={i}
                    className={cn(
                      "h-1.5 flex-1 rounded-full transition-colors",
                      i in results ? (results[i] ? "bg-lx-glow" : "bg-lx-coral") : i === idx ? "bg-lx-sand" : "bg-[rgba(246,230,204,0.12)]",
                    )}
                  />
                ))}
              </div>
              <span className="text-xs font-semibold tabular-nums text-lx-cream">{idx + 1} / {tasks.length}</span>
            </div>
            <ExerciseEngine
              key={current.id}
              exercise={current}
              localCheck
              onComplete={(r) => setResults((prev) => ({ ...prev, [idx]: r.isCorrect }))}
              showNext={!isLast}
              onNext={() => setIdx((i) => i + 1)}
            />
          </section>

          <footer className="lx-glass lx-rim mt-4 flex flex-wrap items-center gap-4 px-5 py-4">
            <Trophy className="h-6 w-6 shrink-0 text-lx-sand" strokeWidth={1.4} />
            <div className="min-w-[180px] flex-1">
              <p className="text-sm text-lx-cream">Прогресс практики: {answered} из {tasks.length}</p>
              <div className="mt-2 h-2 overflow-hidden rounded-full border border-[rgba(246,230,204,0.18)] bg-[rgba(4,31,36,0.6)]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Прогресс практики">
                <div className="h-full rounded-full bg-[linear-gradient(90deg,#f6dcaa,#dfbd91)] shadow-[0_0_10px_rgba(246,220,170,0.6)] transition-[width] duration-300" style={{ width: `${Math.max(3, pct)}%` }} />
              </div>
            </div>
            <span className="text-sm font-semibold tabular-nums text-lx-cream">{pct}%</span>
            {isLast && idx in results && (
              <button
                type="button"
                onClick={() => setFinished(true)}
                className="lx-btn-sand inline-flex h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold"
              >
                <CheckCircle2 className="h-4 w-4" /> Посмотреть результат
              </button>
            )}
          </footer>
        </>
      )}
    </div>
  )
}
