"use client"

import { useEffect, useMemo, useState } from "react"
import { ArrowRight, Check, Minus, Plus, RotateCcw, X } from "lucide-react"

export interface ShowQuestion {
  id: string
  textRu: string
  textHe: string | null
  options: string[]
  correctAnswer: string
  explanation: string | null
}

export interface ShowLevel { value: string; label: string; questions: ShowQuestion[] }

const SIZES = [1, 1.15, 1.3, 1.5, 1.75, 2]
const KEY = "alef-show-size"

type LevelResult = { label: string; score: number; total: number; passed: boolean }

function shuffled<T>(list: T[]) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * The level test for a trial lesson in Google Meet: the teacher shares this tab and goes through it with the person.
 * Same rule as the student's test: level by level from zero, half the answers right moves on.
 * Nothing is saved; the result is on screen at the end.
 */
export function ShowDiagnostic({ levels }: { levels: ShowLevel[] }) {
  const [size, setSize] = useState(2)
  const [levelIdx, setLevelIdx] = useState(0)
  const [qIdx, setQIdx] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [results, setResults] = useState<LevelResult[]>([])
  const [between, setBetween] = useState<LevelResult | null>(null) // a level just passed
  const [finalLevel, setFinalLevel] = useState<string | null>(null)
  const [round, setRound] = useState(0) // a new round reshuffles the answers
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const raw = window.localStorage.getItem(KEY)
    const saved = raw === null ? NaN : Number(raw)
    // Reading the saved size once on open; the page renders with the default first
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (Number.isInteger(saved) && saved >= 0 && saved < SIZES.length) setSize(saved)
    setMounted(true)
  }, [])

  function changeSize(next: number) {
    const v = Math.max(0, Math.min(SIZES.length - 1, next))
    setSize(v)
    window.localStorage.setItem(KEY, String(v))
  }

  const level = levels[levelIdx]
  const question = level?.questions[qIdx]
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const options = useMemo(() => (question ? (mounted ? shuffled(question.options) : question.options) : []), [question?.id, round, mounted])

  function pick(o: string) {
    if (picked !== null || !question) return
    setPicked(o)
    if (o === question.correctAnswer) setScore((s) => s + 1)
  }

  function next() {
    if (!level) return
    if (qIdx + 1 < level.questions.length) {
      setQIdx(qIdx + 1)
      setPicked(null)
      return
    }
    finishLevel(score)
  }

  /** The level is over (or the teacher stopped it): move on, or end on this level */
  function finishLevel(finalScore: number, stopped = false) {
    const total = level.questions.length
    const passed = !stopped && finalScore * 2 >= total
    const r = { label: level.label, score: finalScore, total, passed }
    setResults((prev) => [...prev, r])
    setPicked(null)
    if (passed && levelIdx + 1 < levels.length) setBetween(r)
    else setFinalLevel(level.label)
  }

  function nextLevel() {
    setBetween(null)
    setLevelIdx(levelIdx + 1)
    setQIdx(0)
    setScore(0)
  }

  function restart() {
    setLevelIdx(0); setQIdx(0); setPicked(null); setScore(0)
    setResults([]); setBetween(null); setFinalLevel(null); setRound((r) => r + 1)
  }

  const button = "flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink hover:border-ink-3 disabled:opacity-40"
  const primary = "ds-press inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-medium text-white hover:bg-ink-hover"

  return (
    <div className="flex h-dvh flex-col bg-surface">
      <header className="flex items-center justify-between gap-3 border-b border-neutral-soft px-5 py-3">
        <div className="min-w-0">
          <p className="text-xs text-ink-2">
            {finalLevel ? "Диагностика завершена" : `Уровень: ${level?.label ?? ""}${question && !between ? ` · вопрос ${qIdx + 1} из ${level.questions.length}` : ""}`}
          </p>
          <h1 className="text-[22px] font-normal leading-tight tracking-[-0.03em] text-ink">Диагностика уровня иврита</h1>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="hidden text-xs text-ink-3 lg:inline">Размер текста</span>
          <button type="button" className={button} onClick={() => changeSize(size - 1)} disabled={size === 0} aria-label="Мельче" title="Мельче"><Minus className="h-4 w-4" /></button>
          <button type="button" className={button} onClick={() => changeSize(size + 1)} disabled={size === SIZES.length - 1} aria-label="Крупнее" title="Крупнее"><Plus className="h-4 w-4" /></button>
          <button type="button" className={button} onClick={() => window.close()} aria-label="Закрыть" title="Закрыть вкладку"><X className="h-4 w-4" /></button>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-5 py-6">
        {/* The width is limited outside the zoom, so bigger text wraps instead of running off the screen */}
        <div className="mx-auto max-w-5xl">
        <div style={{ zoom: SIZES[size] }}>
          {finalLevel ? (
            <div className="space-y-5 text-center">
              <p className="text-sm text-ink-2">Ваш уровень</p>
              <p className="text-[34px] font-normal tracking-[-0.03em] text-ink">{finalLevel}</p>
              <ul className="mx-auto max-w-sm space-y-1.5 text-start">
                {results.map((r) => (
                  <li key={r.label} className="flex items-center justify-between rounded-xl bg-neutral-soft px-4 py-2 text-sm text-ink">
                    <span>{r.label}</span>
                    <span className={r.passed ? "font-medium" : "text-ink-2"}>{r.score} из {r.total}{r.passed ? " ✓" : ""}</span>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={restart} className={primary}><RotateCcw className="h-4 w-4" /> Пройти заново</button>
            </div>
          ) : between ? (
            <div className="space-y-4 text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-mint"><Check className="h-7 w-7 text-ink" /></span>
              <p className="text-[26px] font-normal tracking-[-0.03em] text-ink">Уровень «{between.label}» пройден</p>
              <p className="text-sm text-ink-2">Правильно {between.score} из {between.total}</p>
              <button type="button" onClick={nextLevel} className={primary}>
                Дальше: {levels[levelIdx + 1]?.label} <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : question ? (
            <div className="space-y-5">
              <div className="flex gap-1" aria-hidden="true">
                {level.questions.map((_, i) => (
                  <div key={i} className={`h-1.5 flex-1 rounded-full ${i < qIdx ? "bg-ink" : i === qIdx ? "bg-ink-3" : "bg-neutral-soft"}`} />
                ))}
              </div>
              <p className="text-xl text-ink" dir="auto">{question.textRu}</p>
              {question.textHe && <p className="hebrew-text text-2xl text-ink" dir="rtl">{question.textHe}</p>}
              <div className="grid gap-2 sm:grid-cols-2">
                {options.map((o) => {
                  const isPicked = picked === o
                  const isRight = o === question.correctAnswer
                  const tone = picked === null ? "border-line hover:border-ink-3"
                    : isRight ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                    : isPicked ? "border-red-300 bg-red-50 text-red-900" : "border-line opacity-60"
                  return (
                    <button key={o} type="button" dir="auto" onClick={() => pick(o)} disabled={picked !== null}
                      className={`rounded-2xl border px-4 py-3 text-start text-base text-ink transition-colors ${tone}`}>
                      {o}
                    </button>
                  )
                })}
              </div>
              {picked !== null && (
                <div className="space-y-3">
                  <p className="text-sm text-ink-2" dir="auto">
                    {picked === question.correctAnswer ? "Правильно!" : `Правильный ответ: ${question.correctAnswer}`}
                    {question.explanation ? ` ${question.explanation}` : ""}
                  </p>
                  <button type="button" onClick={next} className={primary}>
                    {qIdx + 1 < level.questions.length ? "Следующий вопрос" : "Итог уровня"} <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-ink-2">На этом уровне нет вопросов</p>
          )}
        </div>
        </div>
      </main>

      {!finalLevel && !between && question && (
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-soft px-5 py-3 text-xs text-ink-2">
          <span>Правильно на этом уровне: {score}</span>
          {/* For the teacher: when it is clear the person is at this level, the rest of the questions can be skipped */}
          <button type="button" onClick={() => finishLevel(score, true)} className="rounded-full border border-line px-3 py-1.5 hover:bg-neutral-soft">
            Остановиться на этом уровне
          </button>
        </footer>
      )}
    </div>
  )
}
