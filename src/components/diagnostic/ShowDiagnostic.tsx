"use client"

import { useEffect, useMemo, useState } from "react"
import { ArrowRight, Check, Loader2, Minus, Plus, RotateCcw, Sparkles, X } from "lucide-react"
import { gradeShowWriting } from "@/server/actions/diagnostic-teacher"
import { DIAG_PASS, DIAG_SECTIONS, fillIsCorrect, sectionOf, weightedScore, type SectionResult } from "@/lib/diagnostic-format"

export interface ShowQuestion {
  id: string
  type: string
  section: string | null
  passage: string | null
  textRu: string
  textHe: string | null
  options: string[]
  correctAnswer: string
  explanation: string | null
}

export interface ShowLevel { value: string; label: string; questions: ShowQuestion[] }

const SIZES = [1, 1.15, 1.3, 1.5, 1.75, 2]
const KEY = "alef-show-size"
const GRADES = [0, 50, 80, 100]

type LevelResult = { label: string; score: number; passed: boolean }
/** One answered task: right or wrong, or the writing grade out of 100 */
type Done = { right: boolean; text?: string; grade?: number; comment?: string }

function shuffled<T>(list: T[]) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const ORDER = { LANGUAGE: 0, READING: 1, WRITING: 2 }

/**
 * The level test for a trial lesson in Google Meet: the teacher shares this tab and goes through it with the person.
 * Same rule as the student's test: level by level from zero, built like the end-of-ulpan exam (language 40,
 * reading 30, writing 30), from 50 points out of 100 moves on. Nothing is saved; the result is on screen at the end.
 */
export function ShowDiagnostic({ levels: raw }: { levels: ShowLevel[] }) {
  const levels = useMemo(() => raw.map((l) => ({
    ...l,
    questions: l.questions.map((q, i) => ({ q, i }))
      .sort((a, b) => ORDER[sectionOf(a.q.section)] - ORDER[sectionOf(b.q.section)] || a.i - b.i).map((x) => x.q),
  })), [raw])
  const [size, setSize] = useState(2)
  const [levelIdx, setLevelIdx] = useState(0)
  const [qIdx, setQIdx] = useState(0)
  const [done, setDone] = useState<Record<string, Done>>({})
  const [typed, setTyped] = useState("")
  const [grading, setGrading] = useState(false)
  const [results, setResults] = useState<LevelResult[]>([])
  const [between, setBetween] = useState<LevelResult | null>(null) // a level just passed
  const [finalLevel, setFinalLevel] = useState<string | null>(null)
  const [round, setRound] = useState(0) // a new round reshuffles the answers
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const rawSize = window.localStorage.getItem(KEY)
    const saved = rawSize === null ? NaN : Number(rawSize)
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
  const answered = question ? done[question.id] : undefined
  const section = sectionOf(question?.section)
  const isWriting = question?.type === "WRITTEN"
  const isFill = question?.type === "FILL_BLANK"
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const options = useMemo(() => (question && !isWriting && !isFill ? (mounted ? shuffled(question.options) : question.options) : []), [question?.id, round, mounted])

  function mark(d: Done) {
    if (!question) return
    setDone((prev) => ({ ...prev, [question.id]: d }))
  }

  async function grade() {
    if (!question || !typed.trim()) return
    setGrading(true)
    const res = await gradeShowWriting(question.id, typed)
    setGrading(false)
    if (res.success) mark({ right: res.score >= DIAG_PASS, text: typed, grade: res.score, comment: res.comment })
    else mark({ right: false, text: typed, comment: `${res.error}. Поставьте оценку сами.` })
  }

  function levelScore() {
    const parts: SectionResult[] = level.questions.flatMap((q) => {
      const d = done[q.id]
      if (!d) return []
      const s = sectionOf(q.section)
      if (q.type === "WRITTEN") return d.grade === undefined ? [] : [{ section: s, got: d.grade / 100, max: 1 }]
      return [{ section: s, got: d.right ? 1 : 0, max: 1 }]
    })
    return weightedScore(parts)
  }

  function next() {
    if (!level) return
    setTyped("")
    if (qIdx + 1 < level.questions.length) {
      setQIdx(qIdx + 1)
      return
    }
    finishLevel()
  }

  /** The level is over (or the teacher stopped it): move on, or end on this level */
  function finishLevel(stopped = false) {
    const score = levelScore()
    const passed = !stopped && score >= DIAG_PASS
    const r = { label: level.label, score, passed }
    setResults((prev) => [...prev, r])
    setTyped("")
    if (passed && levelIdx + 1 < levels.length) setBetween(r)
    else setFinalLevel(level.label)
  }

  function nextLevel() {
    setBetween(null)
    setLevelIdx(levelIdx + 1)
    setQIdx(0)
  }

  function restart() {
    setLevelIdx(0); setQIdx(0); setDone({}); setTyped("")
    setResults([]); setBetween(null); setFinalLevel(null); setRound((r) => r + 1)
  }

  const button = "lx-btn-ghost flex h-10 w-10 items-center justify-center rounded-full disabled:opacity-40"
  const primary = "ds-press inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-medium text-white hover:bg-ink-hover disabled:opacity-50"
  const input = "w-full rounded-2xl border border-line bg-transparent px-4 py-3 text-base text-ink focus:outline-none focus:ring-2 focus:ring-ink-3"

  return (
    <div className="flex h-dvh flex-col bg-[rgba(6,40,44,0.88)]">
      <header className="flex items-center justify-between gap-3 border-b border-neutral-soft px-5 py-3">
        <div className="min-w-0">
          <p className="text-xs text-ink-2">
            {finalLevel ? "Диагностика завершена" : `Уровень: ${level?.label ?? ""}${question && !between ? ` · ${DIAG_SECTIONS.find((s) => s.key === section)?.label} · задание ${qIdx + 1} из ${level.questions.length}` : ""}`}
          </p>
          <h1 className="text-title font-normal leading-tight tracking-[-0.03em] text-ink">Диагностика уровня иврита</h1>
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
                    <span className={r.passed ? "font-medium" : "text-ink-2"}>{r.score} из 100{r.passed ? " ✓" : ""}</span>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={restart} className={primary}><RotateCcw className="h-4 w-4" /> Пройти заново</button>
            </div>
          ) : between ? (
            <div className="space-y-4 text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-mint"><Check className="h-7 w-7 text-ink" /></span>
              <p className="text-[26px] font-normal tracking-[-0.03em] text-ink">Уровень «{between.label}» пройден</p>
              <p className="text-sm text-ink-2">{between.score} баллов из 100</p>
              <button type="button" onClick={nextLevel} className={primary}>
                Дальше: {levels[levelIdx + 1]?.label} <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
              </button>
            </div>
          ) : question ? (
            <div className="space-y-5">
              <div className="flex gap-1" aria-hidden="true">
                {level.questions.map((_, i) => (
                  <div key={i} className={`h-1.5 flex-1 rounded-full ${i < qIdx ? "bg-ink" : i === qIdx ? "bg-ink-3" : "bg-neutral-soft"}`} />
                ))}
              </div>
              {section === "READING" && question.passage && (
                <div className="hebrew-text whitespace-pre-line rounded-2xl bg-neutral-soft px-5 py-4 text-xl leading-relaxed text-ink" dir="rtl">{question.passage}</div>
              )}
              <p className="text-xl text-ink" dir="auto">{question.textRu}</p>
              {question.textHe && <p className="hebrew-text text-2xl text-ink" dir="rtl">{question.textHe}</p>}

              {isWriting ? (
                <div className="space-y-3">
                  <textarea className={`${input} hebrew-text min-h-40`} dir="rtl" value={answered?.text ?? typed} disabled={!!answered}
                    onChange={(e) => setTyped(e.target.value)} placeholder="Текст ученика на иврите" />
                  {!answered ? (
                    <button type="button" onClick={grade} disabled={grading || !typed.trim()} className={primary}>
                      {grading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Проверить с ChatGPT
                    </button>
                  ) : (
                    <div className="space-y-3">
                      {answered.grade !== undefined && <p className="text-base text-ink">Оценка: <b>{answered.grade}</b> из 100</p>}
                      {answered.comment && <p className="text-sm text-ink-2">{answered.comment}</p>}
                      <div className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
                        Ваша оценка:
                        {GRADES.map((g) => (
                          <button key={g} type="button" onClick={() => mark({ ...answered, grade: g, right: g >= DIAG_PASS })}
                            className={`rounded-full border px-3 py-1 ${answered.grade === g ? "border-ink bg-ink text-white" : "border-line hover:bg-neutral-soft"}`}>{g}</button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : isFill ? (
                <div className="space-y-3">
                  <input className={`${input} hebrew-text`} dir="rtl" value={answered?.text ?? typed} disabled={!!answered}
                    onChange={(e) => setTyped(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && typed.trim() && !answered) mark({ right: fillIsCorrect(typed, question.correctAnswer, question.options), text: typed }) }}
                    placeholder="Ответ" />
                  {!answered && (
                    <button type="button" disabled={!typed.trim()} className={primary}
                      onClick={() => mark({ right: fillIsCorrect(typed, question.correctAnswer, question.options), text: typed })}>
                      Проверить
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {options.map((o) => {
                    const isPicked = answered?.text === o
                    const isRight = o === question.correctAnswer
                    const tone = !answered ? "border-line hover:border-ink-3"
                      : isRight ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                      : isPicked ? "border-red-300 bg-red-50 text-red-900" : "border-line opacity-60"
                    return (
                      <button key={o} type="button" dir="auto" onClick={() => !answered && mark({ right: isRight, text: o })} disabled={!!answered}
                        className={`rounded-2xl border px-4 py-3 text-start text-base text-ink transition-colors ${tone}`}>
                        {o}
                      </button>
                    )
                  })}
                </div>
              )}

              {answered && (
                <div className="space-y-3">
                  {!isWriting && (
                    <p className="text-sm text-ink-2" dir="auto">
                      {answered.right ? "Правильно!" : `Правильный ответ: ${question.correctAnswer}`}
                      {question.explanation ? ` ${question.explanation}` : ""}
                    </p>
                  )}
                  <button type="button" onClick={next} className={primary} disabled={isWriting && answered.grade === undefined}>
                    {qIdx + 1 < level.questions.length ? "Следующее задание" : "Итог уровня"} <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-ink-2">На этом уровне нет заданий</p>
          )}
        </div>
        </div>
      </main>

      {!finalLevel && !between && question && (
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-soft px-5 py-3 text-xs text-ink-2">
          <span>Баллы на этом уровне сейчас: {levelScore()} из 100 (переход — от {DIAG_PASS})</span>
          {/* For the teacher: when it is clear the person is at this level, the rest of the tasks can be skipped */}
          <button type="button" onClick={() => finishLevel(true)} className="rounded-full border border-line px-3 py-1.5 hover:bg-neutral-soft">
            Остановиться на этом уровне
          </button>
        </footer>
      )}
    </div>
  )
}
