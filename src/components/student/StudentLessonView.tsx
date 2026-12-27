"use client"

import { useState, useCallback, useEffect, useMemo, useRef } from "react"
import Link from "next/link"
import type { ExerciseData } from "@/types/exercise"
import ExerciseEngine from "@/components/exercise/ExerciseEngine"
import { getLevelLabel, cn } from "@/lib/utils"
import {
  ArrowLeft, ArrowRight, BookOpen, CheckCircle2, ChevronRight, Circle, Eye, Layers, ListChecks, ListTree,
  Bookmark, BookmarkCheck, BookmarkPlus, Lightbulb, NotebookPen, Pin, Play, Plus, Puzzle, Send, X,
} from "lucide-react"
import { isTeacherNote } from "@/lib/teacher-notes"
import { completeLessonAttempt } from "@/server/actions/lessons"
import { toast } from "sonner"
import { nikud } from "@/components/ui/nikud-text"
import { FoxCompanion, foxReact } from "@/components/brand/FoxCompanion"
import { EmberSlot } from "@/components/ember/EmberSlot"
import { CheerFox, CheerPhrase } from "@/components/ember/LessonCheer"
import type { EmberAudience } from "@/lib/ember-settings"
import { FlashcardStudyClient } from "./FlashcardStudyClient"
import { AddWordDialog } from "./AddWordDialog"
import { keepLessonWord } from "@/server/actions/own-words"
import { wordFromTap } from "@/lib/word-at-point"
import type { OwnWord, WordDraft } from "@/lib/own-words"

interface FlashcardData {
  id: string
  wordHe: string
  wordHeVowels: string | null
  translationRu: string
  partOfSpeech: string | null
  exampleHe: string | null
  exampleRu: string | null
  progress: { easeFactor: number; interval: number; repetitions: number; dueDate: Date } | null
}

interface LessonData {
  id: string
  titleRu: string
  titleHe?: string
  descriptionRu?: string
  content: unknown
  level: string
  durationMinutes?: number
  exercises: ExerciseData[]
  flashcards: FlashcardData[]
}

interface LessonNote {
  id: string
  text: string
  fromTeacher: boolean
  date: string
}

interface Props {
  lesson: LessonData
  isPreview?: boolean
  lessonAttemptId?: string
  notes?: LessonNote[]
  /** Words the student saved from this lesson */
  ownWords?: OwnWord[]
  /** Open straight on the exercises or the flashcards (links from the dashboard) */
  initialBlock?: "exercises" | "flashcards"
  /** «Показать ученику»: the teacher's shared screen. Nothing is saved, the text size is hers */
  show?: { zoom: number; controls: React.ReactNode }
  /** A child or an adult student: Little Ember's behaviour is set apart for them */
  audience?: EmberAudience
}

type Block = "lesson" | "exercises" | "flashcards"

const BLOCK_LABEL: Record<Block, string> = { lesson: "Материал", exercises: "Упражнения", flashcards: "Карточки" }

export default function StudentLessonView({ lesson, isPreview = false, lessonAttemptId, notes = [], ownWords = [], initialBlock, show, audience = "adult" }: Props) {
  const [tab, setTab] = useState<Block>(() =>
    (initialBlock === "exercises" && lesson.exercises.length > 0) || (initialBlock === "flashcards" && lesson.flashcards.length > 0)
      ? initialBlock : "lesson")
  const canvasRef = useRef<HTMLDivElement>(null)
  const [currentExIdx, setCurrentExIdx] = useState(0)
  // Exercises answered before a reload count as done, with their first result (audit B-06)
  const [completedExercises, setCompletedExercises] = useState<Set<number>>(
    () => new Set(lesson.exercises.flatMap((ex, i) => (ex.previous ? [i] : []))),
  )
  const countedRef = useRef<Set<number>>(new Set(lesson.exercises.flatMap((ex, i) => (ex.previous ? [i] : []))))
  const [scores, setScores] = useState<{ correct: number; total: number }>(() => {
    const checked = lesson.exercises.filter((ex) => ex.previous && !ex.previous.pending)
    return { correct: checked.filter((ex) => ex.previous!.isCorrect).length, total: checked.length }
  })
  const [finished, setFinished] = useState(false)
  // Contents and notes slide over the lesson, so the lesson itself keeps the whole screen
  const [sheetOpen, setSheetOpen] = useState(false)
  // Words go to the cards from the student's own lesson only: the preview and the shared screen save nothing
  const canSaveWords = !isPreview && !show
  const [draft, setDraft] = useState<WordDraft | null>(null)
  const [savedWords, setSavedWords] = useState(ownWords)
  const [keptCards, setKeptCards] = useState<Set<string>>(() => new Set(lesson.flashcards.flatMap((c) => (c.progress ? [c.id] : []))))
  const [keeping, setKeeping] = useState<string | null>(null)

  async function keepCard(id: string) {
    setKeeping(id)
    const res = await keepLessonWord(id).catch(() => ({ success: false, error: undefined }))
    setKeeping(null)
    if (!res.success) return void toast.error(res.error ?? "Не получилось сохранить")
    setKeptCards((prev) => new Set([...prev, id]))
    toast.success("Слово ждёт вас в карточках")
  }

  const exercises = lesson.exercises

  useEffect(() => {
    if (!sheetOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSheetOpen(false) }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [sheetOpen])

  const handleExerciseComplete = useCallback((idx: number, result: { isCorrect: boolean; score: number; pending?: boolean }) => {
    // The fox answers: glad at a right answer; calm and curious at a wrong one (never disappointed). Results are not touched
    if (result.isCorrect) foxReact("success")
    else if (!result.pending) foxReact("hint")
    // An exercise is counted once, even if its result comes again
    if (countedRef.current.has(idx)) return
    countedRef.current.add(idx)
    setCompletedExercises((prev) => new Set([...prev, idx]))
    // A written answer waits for the teacher: it is not counted as right or wrong
    if (result.pending) return
    setScores((prev) => ({
      correct: prev.correct + (result.isCorrect ? 1 : 0),
      total: prev.total + 1,
    }))
  }, [])

  async function handleFinishLesson() {
    if (!isPreview && lessonAttemptId) {
      const result = await completeLessonAttempt(lessonAttemptId)
      if (!result.success) {
        toast.error("Не удалось сохранить результат")
        return
      }
    }
    setFinished(true)
    foxReact("complete")
  }

  // On the shared screen the lesson can be gone through again from the start
  function restart() {
    countedRef.current = new Set()
    setCompletedExercises(new Set())
    setScores({ correct: 0, total: 0 })
    setCurrentExIdx(0)
    setFinished(false)
    setTab("lesson")
  }

  const allExercisesDone = exercises.length === 0 || completedExercises.size === exercises.length

  const blocks: Block[] = [
    "lesson",
    ...(exercises.length > 0 ? (["exercises"] as const) : []),
    ...(lesson.flashcards.length > 0 ? (["flashcards"] as const) : []),
  ]
  const blockIdx = blocks.indexOf(tab)
  const sections = useMemo(() => extractHeadings(lesson.content), [lesson.content])

  const openBlock = setTab

  // Each block starts at the top of the canvas
  useEffect(() => {
    canvasRef.current?.scrollTo({ top: 0 })
  }, [tab, currentExIdx])

  function goToSection(i: number) {
    setSheetOpen(false)
    setTab("lesson")
    requestAnimationFrame(() => {
      const el = canvasRef.current?.querySelectorAll<HTMLElement>("[data-lesson-heading]")[i]
      el?.scrollIntoView({ behavior: "smooth", block: "start" })
    })
  }

  // Exercises unlock in order, as the "Далее" button already enforced
  const canOpenExercise = (i: number) => isPreview || i === 0 || completedExercises.has(i) || completedExercises.has(i - 1)

  const progressPct = Math.round(
    ((tab === "lesson" ? 0.5 : 1) + (exercises.length ? (completedExercises.size / exercises.length) * (blocks.length - 1) : 0)) /
      blocks.length * 100,
  )

  /* ---------- Canvas footer navigation ---------- */
  let back: { label: string; onClick: () => void } | null = null
  let next: { label: string; onClick: () => void; disabled?: boolean; finish?: boolean } | null = null

  if (tab === "lesson") {
    next = blocks[1]
      ? { label: blocks[1] === "exercises" ? "К упражнениям" : "К карточкам", onClick: () => openBlock(blocks[1]) }
      : { label: "Завершить урок", onClick: handleFinishLesson, finish: true }
  } else if (tab === "exercises") {
    back = currentExIdx > 0
      ? { label: "Назад", onClick: () => setCurrentExIdx((i) => Math.max(0, i - 1)) }
      : { label: "К материалу", onClick: () => openBlock("lesson") }
    next = currentExIdx < exercises.length - 1
      ? { label: "Далее", onClick: () => setCurrentExIdx((i) => i + 1), disabled: !completedExercises.has(currentExIdx) && !show }
      : { label: "Завершить урок", onClick: handleFinishLesson, disabled: !allExercisesDone && !isPreview, finish: true }
  } else {
    back = { label: "Назад", onClick: () => openBlock(blocks[blockIdx - 1]) }
    next = exercises.length && !allExercisesDone && !show
      ?{ label: "К упражнениям", onClick: () => openBlock("exercises") }
      : { label: "Завершить урок", onClick: handleFinishLesson, finish: true }
  }

  /* ---------- Pieces shared by the student's page and the teacher's shared screen ---------- */

  const canvasBody = (
    <div style={show ? { zoom: show.zoom } : undefined}>
      {finished ? (
        <div className={cn("flex flex-col items-center text-center", show ? "py-14" : "py-8")}>
          {/* The student's own screen: Little Ember celebrates with them. The teacher's shared screen keeps the mark only
              (no 3D while the video call runs) */}
          {show ? (
            <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-lx-cream/40 bg-[radial-gradient(circle_at_35%_30%,rgba(249,220,174,0.35),rgb(var(--lx-tint-mid,16_73_75)/0.6))] shadow-[0_0_30px_rgba(223,189,145,0.35)]">
              <CheckCircle2 className="h-8 w-8 text-lx-sand" strokeWidth={1.5} />
            </span>
          ) : (
            <CheerFox audience={audience} />
          )}
          <h2 className="text-h2 text-lx-text">Урок завершён</h2>
          {scores.total > 0 && (
            <p className="mt-1 text-small text-lx-muted">Упражнения: {scores.correct} из {scores.total} правильно</p>
          )}
          <CheerPhrase correct={scores.correct} total={scores.total} />
          {show ? (
            <button type="button" onClick={restart} className="ds-press lx-btn-sand mt-6 inline-flex h-11 items-center rounded-full px-6 text-small font-semibold">
              Пройти урок ещё раз
            </button>
          ) : (
            <Link href="/student/lessons" className="ds-press lx-btn-sand mt-6 inline-flex h-11 items-center rounded-full px-6 text-small font-semibold">
              Вернуться к урокам
            </Link>
          )}
        </div>
      ) : tab === "lesson" ? (
        lesson.content ? (
          <>
            {lesson.descriptionRu && <p className="mb-4 text-body leading-relaxed text-lx-muted">{lesson.descriptionRu}</p>}
            {canSaveWords && (
              <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card border border-lx-cream/14 bg-lx-deep/40 py-2 pe-2 ps-4">
                <p className="flex min-w-[200px] flex-1 items-center gap-2.5 text-small text-lx-cream">
                  <BookmarkPlus className="h-5 w-5 shrink-0 text-lx-sand" strokeWidth={1.5} aria-hidden="true" />
                  Нажмите на слово на иврите, чтобы сохранить его в карточки
                </p>
                <button type="button" onClick={() => setDraft({ he: "", ru: "" })} className="ds-press lx-btn-ghost inline-flex h-11 items-center gap-2 rounded-full px-4 text-small font-medium">
                  <Plus className="h-4 w-4" aria-hidden="true" /> Своё слово
                </button>
              </div>
            )}
            {/* A tap on a word is a shortcut; with the keyboard the same is done by «Своё слово» above */}
            <div onClick={canSaveWords ? (e) => {
              const found = wordFromTap(e.target as Element, e.clientX, e.clientY)
              if (found) setDraft(found)
            } : undefined}>
              <LessonContent content={lesson.content} />
            </div>
          </>
        ) : (
          <p className="py-10 text-center text-small italic text-lx-muted">Содержание урока не добавлено</p>
        )
      ) : tab === "flashcards" ? (
        <div className="space-y-4 pt-1">
          <p className="text-small text-lx-muted">Нажмите на карточку, чтобы увидеть перевод</p>
          <FlashcardStudyClient cards={lesson.flashcards} noSave={isPreview} />
        </div>
      ) : (
        <div className="space-y-5 pt-1">
          {exercises.length > 1 && (
            <div className="flex gap-1" aria-hidden="true">
              {exercises.map((_, i) => (
                <div
                  key={i}
                  className={cn(
                    "h-1.5 flex-1 rounded-full transition-colors",
                    completedExercises.has(i) ? "bg-lx-sand" : i === currentExIdx ? "bg-lx-cream/45" : "bg-lx-cream/12",
                  )}
                />
              ))}
            </div>
          )}
          {/* key forces remount on exercise change, resetting state */}
          {exercises[currentExIdx] && (
            <ExerciseEngine
              key={exercises[currentExIdx].id}
              exercise={exercises[currentExIdx]}
              isPreview={isPreview && !show}
              // The teacher's screen and preview check answers right in the browser: nothing goes to the student's results
              localCheck={!!show || isPreview}
              lessonAttemptId={lessonAttemptId}
              onComplete={(result) => handleExerciseComplete(currentExIdx, result)}
              showNext={currentExIdx < exercises.length - 1}
              onNext={() => setCurrentExIdx((i) => i + 1)}
            />
          )}
        </div>
      )}
    </div>
  )

  const progressBar = (
    <div className="flex min-w-[120px] flex-1 items-center gap-3">
      <BookOpen className="hidden h-5 w-5 shrink-0 text-lx-sand sm:block" strokeWidth={1.5} />
      <span className="hidden shrink-0 text-small text-lx-cream md:inline">Прогресс урока</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full border border-lx-cream/18 bg-lx-deep/60" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100} aria-label="Прогресс урока">
        <div className="h-full rounded-full bg-[linear-gradient(90deg,#f6dcaa,#dfbd91)] shadow-[0_0_10px_rgba(246,220,170,0.6)] transition-[width] duration-300" style={{ width: `${Math.max(3, progressPct)}%` }} />
      </div>
      <span className="text-label font-semibold tabular-nums text-lx-cream">
        {tab === "exercises" ? `${currentExIdx + 1} / ${exercises.length}` : `${progressPct}%`}
      </span>
    </div>
  )

  const footerNav = !finished && (
    <>
      {back ? (
        <button type="button" onClick={back.onClick} className="ds-press lx-btn-ghost inline-flex h-11 items-center gap-2 rounded-full px-5 text-small font-medium">
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> {back.label}
        </button>
      ) : null}
      {next && (
        <button
          type="button"
          onClick={next.onClick}
          disabled={next.disabled}
          data-paw=""
          className="ds-press lx-btn-sand inline-flex h-11 items-center gap-2 rounded-full px-6 text-body font-semibold disabled:cursor-not-allowed disabled:opacity-45"
        >
          {next.label}
          {next.finish ? <CheckCircle2 className="h-4 w-4" /> : <ArrowRight className="h-4 w-4 rtl:rotate-180" />}
        </button>
      )}
    </>
  )

  const contentsButton = (
    <button
      type="button"
      onClick={() => setSheetOpen(true)}
      aria-label="Содержание и заметки"
      title="Содержание и заметки"
      className={cn("lx-btn-ghost inline-flex h-10 items-center gap-2 rounded-full px-3 text-small font-medium sm:px-4", !show && "xl:hidden")}
    >
      <ListTree className="h-[18px] w-[18px]" strokeWidth={1.75} />
      <span className="hidden sm:inline">Содержание</span>
    </button>
  )

  const planList = (
    <ol className="relative mt-3 space-y-1.5">
      <span className="absolute inset-y-4 start-[19px] w-px bg-lx-cream/22" aria-hidden="true" />
      {blocks.map((b) => {
        const active = tab === b && !finished
        const Icon = b === "lesson" ? BookOpen : b === "exercises" ? ListChecks : Layers
        const meta = b === "lesson"
          ? (sections.length ? `${sections.length} ${plural(sections.length, "раздел", "раздела", "разделов")}` : "Теория и примеры")
          : b === "exercises" ? `${completedExercises.size} из ${exercises.length}` : `${lesson.flashcards.length} ${plural(lesson.flashcards.length, "слово", "слова", "слов")}`
        return (
          <li key={b}>
            <button
              type="button"
              onClick={() => { openBlock(b); setSheetOpen(false) }}
              aria-current={active ? "step" : undefined}
              className={cn(
                "relative flex w-full items-center gap-3 rounded-full py-2 pe-4 ps-2 text-start text-body transition-colors",
                active ? "lx-btn-sand font-semibold" : "text-lx-cream hover:bg-lx-cream/8",
              )}
            >
              <span className={cn(
                "relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                active ? "bg-lx-on-sand text-lx-sand" : "border border-lx-cream/45 bg-[#0b3a3d] text-lx-sand",
              )}>
                {active ? <Play className="h-3 w-3 fill-current" /> : <Icon className="h-3 w-3" />}
              </span>
              <span className="min-w-0 flex-1 truncate">{BLOCK_LABEL[b]}</span>
              <span className={cn("shrink-0 text-label tabular-nums", active ? "text-lx-on-sand/80" : "text-lx-muted")}>{meta}</span>
            </button>
            {b === "lesson" && sections.length > 0 && (
              <ul className="ms-[38px] mt-1 space-y-0.5 border-s border-lx-cream/12 ps-3">
                {sections.map((s, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => goToSection(i)} className="block w-full truncate rounded-chip px-2 py-1 text-start text-small text-lx-muted hover:bg-lx-cream/6 hover:text-lx-cream">
                      {nikud(s)}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {b === "exercises" && tab === "exercises" && exercises.length > 1 && (
              <ul className="ms-[38px] mt-1 space-y-0.5 border-s border-lx-cream/12 ps-3">
                {exercises.map((ex, i) => (
                  <li key={ex.id}>
                    <button
                      type="button"
                      disabled={!canOpenExercise(i)}
                      onClick={() => { setCurrentExIdx(i); openBlock("exercises"); setSheetOpen(false) }}
                      className={cn(
                        "flex w-full items-center gap-1.5 rounded-chip px-2 py-1 text-start text-small disabled:cursor-not-allowed disabled:opacity-40",
                        i === currentExIdx ? "text-lx-sand" : "text-lx-muted hover:bg-lx-cream/6 hover:text-lx-cream",
                      )}
                    >
                      {completedExercises.has(i) ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <Circle className="h-3.5 w-3.5 shrink-0" />}
                      <span className="truncate">{nikud(ex.titleRu ?? `Упражнение ${i + 1}`)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </li>
        )
      })}
    </ol>
  )

  const lessonWords = lesson.flashcards.length > 0 ? (
    <ul className="divide-y divide-lx-cream/10">
      {lesson.flashcards.map((c) => (
        <li key={c.id} className="flex items-center gap-1">
          <button type="button" onClick={() => { openBlock("flashcards"); setSheetOpen(false) }} className="grid min-h-11 min-w-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 px-1 py-2 text-start hover:bg-lx-cream/5">
            <span className="hebrew-text max-w-full justify-self-start truncate text-[20px] text-lx-text" dir="rtl">{c.wordHeVowels || c.wordHe}</span>
            <span className="truncate text-small text-lx-cream/85">{c.translationRu}</span>
          </button>
          {canSaveWords && (keptCards.has(c.id) ? (
            <span title="Уже в ваших карточках" className="flex h-11 w-9 shrink-0 items-center justify-center text-lx-sand">
              <BookmarkCheck className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
              <span className="sr-only">Уже в ваших карточках</span>
            </span>
          ) : (
            <button
              type="button"
              disabled={keeping === c.id}
              onClick={() => keepCard(c.id)}
              aria-label={`Сохранить в карточки: ${c.translationRu}`}
              title="Сохранить в карточки"
              className="ds-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lx-cream/80 hover:bg-lx-cream/8 hover:text-lx-sand disabled:opacity-50"
            >
              <Bookmark className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </button>
          ))}
        </li>
      ))}
    </ul>
  ) : (
    <p className="py-6 text-center text-small text-lx-muted">В этом уроке нет карточек слов</p>
  )

  const wordsList = (
    <>
      {savedWords.length > 0 && (
        <div className="mb-3">
          <p className="flex items-center gap-1.5 px-1 pb-1 text-small font-semibold text-lx-sand">
            <BookmarkCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> Вы сохранили
          </p>
          <ul className="divide-y divide-lx-cream/10 rounded-card border border-lx-sand/30 bg-lx-deep/35 px-2">
            {savedWords.map((w) => (
              <li key={w.id} className="grid min-h-11 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 px-1 py-2">
                <span className="hebrew-text max-w-full justify-self-start break-words text-[20px] text-lx-text" dir="rtl">{w.he}</span>
                <span className="break-words text-small text-lx-cream/85">{w.ru}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {(lesson.flashcards.length > 0 || savedWords.length === 0) && lessonWords}
    </>
  )

  const notesPanel = (
    <section className="flex min-h-0 flex-col" aria-label="Заметки к уроку">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-title text-lx-text">
          <NotebookPen className="h-5 w-5 text-lx-sand" strokeWidth={1.5} /> Заметки
        </h2>
        <Link href="/student/notes" className="rounded-full border border-lx-cream/25 px-3 py-1 text-label text-lx-cream hover:bg-lx-cream/10">Все заметки</Link>
      </div>
      {isPreview && <p className="mt-1 text-label text-lx-muted">В предпросмотре заметки не показываются</p>}
      <div className="mt-3 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto scrollbar-thin pe-1">
        {notes.map((n) => (
          <div key={n.id} className={cn("flex items-start gap-2.5", !n.fromTeacher && "flex-row-reverse")}>
            <span className={cn(
              "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-label font-semibold",
              n.fromTeacher ? "lx-btn-sand" : "border border-lx-cream/30 bg-lx-panel/80 text-lx-cream",
            )}>
              {n.fromTeacher ? "П" : "Я"}
            </span>
            <div className={cn("min-w-0 max-w-[85%]", !n.fromTeacher && "text-end")}>
              <div className={cn(
                "whitespace-pre-line rounded-card border border-lx-cream/12 px-3.5 py-2.5 text-start text-small leading-snug text-lx-text",
                n.fromTeacher ? "rounded-ss-[6px] bg-lx-deep/50" : "rounded-se-[6px] bg-lx-teal/25",
              )}>
                {nikud(n.text)}
              </div>
              <p className="mt-1 text-label text-lx-muted">{n.date}</p>
            </div>
          </div>
        ))}
      </div>
      <Link
        href="/student/notes"
        className="group mt-3 flex min-h-[52px] items-center gap-2 rounded-card border border-lx-cream/18 bg-lx-deep/45 ps-4 pe-1.5 text-small text-lx-muted transition-colors hover:border-lx-cream/40"
      >
        <span className="flex-1">Запишите вопрос или новый пример…</span>
        <span className="ds-press lx-btn-sand flex h-9 w-9 items-center justify-center rounded-full">
          <Send className="h-4 w-4" />
        </span>
      </Link>
    </section>
  )

  const resultChips = (
    <div className="flex flex-wrap gap-1.5">
      {exercises.length > 0 && <MiniChip icon={ListChecks}>Упражнения {completedExercises.size}/{exercises.length}</MiniChip>}
      {scores.total > 0 && <MiniChip icon={CheckCircle2}>Верно {scores.correct} из {scores.total}</MiniChip>}
      {lesson.flashcards.length > 0 && <MiniChip icon={Layers}>Карточек {lesson.flashcards.length}</MiniChip>}
    </div>
  )

  /* Below the widest screens the plan, the words and the notes slide over the lesson */
  const sheet = sheetOpen && (
    <div className={cn("fixed inset-0 z-50", !show && "xl:hidden")} role="dialog" aria-modal="true" aria-label="Содержание урока">
      <button type="button" aria-label="Закрыть" className="absolute inset-0 bg-[rgba(2,16,19,0.6)] backdrop-blur-[2px]" onClick={() => setSheetOpen(false)} />
      <div className="lx-glass absolute inset-y-0 end-0 flex w-[min(440px,100vw)] flex-col gap-5 overflow-y-auto scrollbar-thin !rounded-none !bg-[rgb(var(--lx-tint-deep,6_40_44)/0.97)] p-5 md:inset-y-3 md:end-3 md:!rounded-panel">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-title text-lx-text"><ListTree className="h-5 w-5 text-lx-sand" /> План урока</h2>
            <p className="text-label text-lx-muted">{blocks.length} {plural(blocks.length, "блок", "блока", "блоков")} · {getLevelLabel(lesson.level, "ru")}</p>
          </div>
          <button type="button" onClick={() => setSheetOpen(false)} aria-label="Закрыть" className="ds-press lx-btn-ghost flex h-10 w-10 items-center justify-center rounded-full">
            <X className="h-4 w-4" />
          </button>
        </div>
        {planList}
        {(lesson.flashcards.length > 0 || savedWords.length > 0) && (
          <div>
            <h2 className="mb-1 flex items-center gap-2 text-title text-lx-text"><Layers className="h-5 w-5 text-lx-sand" strokeWidth={1.5} /> Слова урока</h2>
            {wordsList}
          </div>
        )}
        {!show && (
          <>
            {resultChips}
            {notesPanel}
          </>
        )}
      </div>
    </div>
  )

  /* ---------- «Показать ученику»: the teacher's shared screen, one canvas on the whole screen ---------- */
  if (show) {
    return (
      <>
        <section className="flex h-dvh flex-col overflow-hidden bg-[rgb(var(--lx-tint-deep,6_40_44)/0.6)]" aria-label="Урок">
          <header className="flex items-start justify-between gap-3 border-b border-lx-cream/10 px-5 pb-3 pt-4 sm:px-7 sm:pt-5">
            <div className="min-w-0">
              <p className="text-label text-lx-muted">
                {finished ? "Урок завершён" : `Блок ${blockIdx + 1} из ${blocks.length} · ${BLOCK_LABEL[tab]}`}
                {" · "}{getLevelLabel(lesson.level, "ru")}
                {lesson.durationMinutes ? ` · ${lesson.durationMinutes} мин` : ""}
              </p>
              <h1 className="mt-0.5 text-h3 text-lx-text sm:text-h2">{lesson.titleRu}</h1>
              {lesson.titleHe && <p className="hebrew-text text-lx-cream/80" dir="rtl">{lesson.titleHe}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {contentsButton}
              {show.controls}
            </div>
          </header>
          <div ref={canvasRef} className="min-h-0 flex-1 overflow-y-auto scrollbar-thin px-5 py-5 sm:px-7">
            {/* On the shared screen the width is limited outside the zoom, so bigger text wraps instead of running off */}
            <div className="mx-auto max-w-5xl">{canvasBody}</div>
          </div>
          {!finished && (
            <footer className="flex flex-wrap items-center gap-3 border-t border-lx-cream/10 px-5 py-3 sm:px-7">
              {progressBar}
              <div className="flex gap-2">{footerNav}</div>
            </footer>
          )}
        </section>
        {sheet}
      </>
    )
  }

  /* ---------- The student's lesson: plan, canvas, words and notes, progress below ---------- */
  return (
    <>
      <div className="flex flex-col gap-4 lg:h-[calc(100dvh-7.5rem)]">
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <nav aria-label="Путь" className="mb-2 inline-flex max-w-full items-center gap-2 rounded-full border border-lx-cream/16 bg-lx-deep/45 py-1 pe-4 ps-1 text-small text-lx-cream backdrop-blur">
              <Link href="/student/lessons" aria-label="Закрыть урок" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-lx-cream/10">
                <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              </Link>
              <Link href="/student/lessons" className="shrink-0 hover:text-lx-text">Уроки</Link>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-lx-muted rtl:rotate-180" />
              <span className="truncate text-lx-muted">{lesson.titleRu}</span>
            </nav>
            <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
              <h1 className="text-h2 leading-[1.05] text-lx-text sm:text-h1">{lesson.titleRu}</h1>
              {lesson.titleHe && <p className="hebrew-text text-[20px] text-lx-cream/85" dir="rtl">{lesson.titleHe}</p>}
            </div>
            <p className="mt-1 text-small text-lx-muted">
              {finished ? "Урок завершён" : `Блок ${blockIdx + 1} из ${blocks.length} · ${BLOCK_LABEL[tab]}`}
              {" · "}Уровень {getLevelLabel(lesson.level, "ru")}
              {lesson.durationMinutes ? ` · ${lesson.durationMinutes} мин` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">{contentsButton}</div>
        </header>

        {isPreview && (
          <div className="flex items-center gap-2 self-start rounded-full border border-lx-glow/35 bg-lx-teal/25 px-4 py-2 text-label font-medium text-lx-glow">
            <Eye className="h-4 w-4 shrink-0" />
            Предпросмотр — результаты не сохраняются
          </div>
        )}

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 xl:grid-cols-[250px_minmax(0,1fr)_300px] 2xl:grid-cols-[270px_minmax(0,1fr)_330px]">
          {/* Plan */}
          <aside className="hidden min-h-0 flex-col gap-4 xl:flex">
            <section className="lx-glass lx-rim min-h-0 overflow-y-auto scrollbar-thin p-4" aria-labelledby="plan-title">
              <h2 id="plan-title" className="flex items-center gap-2 text-title text-lx-text">
                <ListTree className="h-5 w-5 text-lx-sand" strokeWidth={1.5} /> План урока
              </h2>
              {planList}
            </section>
            {/* Beside the plan; at the end of the lesson she moves into the result itself */}
            {!finished && <EmberSlot section="lesson" audience={audience} className="mt-auto justify-center" label="Лисичка рядом с уроком" fallback={<FoxCompanion width={220} label="Лисичка рядом с уроком" />} />}
          </aside>

          {/* Canvas */}
          <section className="lx-glass lx-rim flex min-h-[60vh] flex-col overflow-hidden lg:min-h-0" aria-label="Урок">
            <div className="flex items-center justify-between gap-3 border-b border-lx-cream/10 px-5 py-3 sm:px-6">
              <h2 className="flex items-center gap-2.5 text-title text-lx-text">
                {tab === "lesson" ? <BookOpen className="h-5 w-5 text-lx-sand" strokeWidth={1.5} /> : tab === "exercises" ? <Puzzle className="h-5 w-5 text-lx-sand" strokeWidth={1.5} /> : <Layers className="h-5 w-5 text-lx-sand" strokeWidth={1.5} />}
                {finished ? "Итог" : BLOCK_LABEL[tab]}
              </h2>
              {tab === "exercises" && !finished && exercises.length > 1 && (
                <div className="flex items-center gap-2 text-small tabular-nums text-lx-cream">
                  <button type="button" aria-label="Предыдущее упражнение" disabled={currentExIdx === 0} onClick={() => setCurrentExIdx((i) => Math.max(0, i - 1))} className="ds-press lx-btn-ghost flex h-8 w-8 items-center justify-center rounded-full disabled:opacity-35">
                    <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
                  </button>
                  {currentExIdx + 1} из {exercises.length}
                  <button type="button" aria-label="Следующее упражнение" disabled={!canOpenExercise(currentExIdx + 1) || currentExIdx >= exercises.length - 1} onClick={() => setCurrentExIdx((i) => i + 1)} className="ds-press lx-btn-ghost flex h-8 w-8 items-center justify-center rounded-full disabled:opacity-35">
                    <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                  </button>
                </div>
              )}
            </div>
            <div ref={canvasRef} className="min-h-0 flex-1 overflow-y-auto scrollbar-thin px-5 py-5 sm:px-7">
              <div className="mx-auto max-w-3xl">{canvasBody}</div>
            </div>
          </section>

          {/* Words and notes */}
          <aside className="hidden min-h-0 flex-col gap-4 xl:flex">
            <section className="lx-glass lx-rim flex max-h-[55%] min-h-0 flex-col p-4" aria-labelledby="words-title">
              <div className="flex items-center gap-1 rounded-full border border-lx-cream/14 bg-lx-deep/45 p-1">
                <span id="words-title" className="ds-press lx-btn-sand flex h-8 flex-1 items-center justify-center rounded-full text-small font-semibold">Слова урока</span>
                <Link href="/student/flashcards" className="flex h-8 flex-1 items-center justify-center rounded-full text-small text-lx-cream hover:bg-lx-cream/8">Мои слова</Link>
              </div>
              <div className="mt-2 min-h-0 flex-1 overflow-y-auto scrollbar-thin pe-1">{wordsList}</div>
            </section>
            <section className="lx-glass lx-rim flex min-h-0 flex-1 flex-col gap-3 p-4">
              {resultChips}
              {notesPanel}
            </section>
          </aside>
        </div>

        {!finished && (
          <footer className="lx-glass lx-rim sticky bottom-[calc(var(--lx-bar)+8px)] z-20 flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:static">
            {progressBar}
            <div className="flex gap-2">{footerNav}</div>
          </footer>
        )}
      </div>
      {sheet}
      {draft && (
        <AddWordDialog
          draft={draft}
          lessonId={lesson.id}
          lessonCards={lesson.flashcards}
          onClose={() => setDraft(null)}
          onSaved={(r) => {
            if ("lessonCardId" in r) setKeptCards((prev) => new Set([...prev, r.lessonCardId]))
            else setSavedWords((prev) => [r.word, ...prev.filter((w) => w.id !== r.word.id)])
          }}
        />
      )}
    </>
  )
}

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10, m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}

function MiniChip({ icon: Icon, children }: { icon: typeof Layers; children: React.ReactNode }) {
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-lx-cream/16 bg-lx-cream/6 px-2.5 text-label font-medium text-lx-cream">
      <Icon className="h-3.5 w-3.5 text-lx-sand" /> {children}
    </span>
  )
}

const headingText = (n: TipTapNodeType): string => (n.text ?? "") + (n.content ?? []).map(headingText).join("")

// Section titles for the contents list, in the same order the canvas renders headings
function extractHeadings(content: unknown): string[] {
  if (Array.isArray(content)) {
    return (content as SeedBlock[]).filter((b) => b.type === "heading").map((b) => (b as { text: string }).text)
  }
  const doc = content as { content?: TipTapNodeType[] } | null
  return (doc?.content ?? []).filter((n) => n.type === "heading").map(headingText).filter(Boolean)
}

// Render lesson content — supports both TipTap JSON and custom seed block format
export function LessonContent({ content }: { content: unknown }) {
  if (!content) return null

  // Custom seed format: array of blocks [{type, text, ...}]
  if (Array.isArray(content)) {
    return (
      <div className="space-y-5">
        {(content as SeedBlock[]).map((block, i) => <SeedBlockNode key={i} block={block} />)}
      </div>
    )
  }

  // TipTap format: {type: "doc", content: [...]}
  if (typeof content === "object") {
    const doc = content as { type?: string; content?: unknown[] }
    if (!doc.content) return null
    return (
      <div className="prose prose-slate max-w-none dark:prose-invert prose-headings:font-bold prose-p:leading-relaxed">
        {groupPipeTables(doc.content as TipTapNodeType[]).map((item, i) =>
          item.kind === "table" ? (
            <div key={i} className="not-prose my-4">
              <SeedBlockNode block={{ type: "table", headers: item.headers, rows: item.rows }} />
            </div>
          ) : (
            <TipTapNode key={i} node={item.node} />
          ),
        )}
      </div>
    )
  }

  return null
}

const plainText = (n: TipTapNodeType): string => (n.text ?? "") + (n.content ?? []).map(plainText).join("")
const splitCells = (s: string) => s.split("|").map((c) => c.trim())

/** «**שָׁלוֹם** [шало́м] — Привет» as written by blocksToTiptap, back as an example card */
function exampleOf(node: TipTapNodeType): Extract<SeedBlock, { type: "example" }> | null {
  const [first, ...rest] = node.content ?? []
  if (node.type !== "paragraph" || first?.type !== "text" || !first.marks?.some((m) => m.type === "bold")) return null
  if (!startsWithHebrew(first.text ?? "")) return null
  const tail = rest.map(plainText).join("").match(/^\s*(?:\[([^\]]*)\])?\s*(?:—\s*([\s\S]+))?$/)
  if (!tail || (!tail[1] && !tail[2])) return null
  return { type: "example", he: first.text ?? "", transliteration: tail[1] ?? "", ru: tail[2] ?? "" }
}

// AI lessons store tables as a bold "a | b | c" paragraph plus a bullet list of "a | b | c" rows
// (the editor has no table node); show them as real tables
function groupPipeTables(nodes: TipTapNodeType[]) {
  type Item = { kind: "node"; node: TipTapNodeType } | { kind: "table"; headers: string[]; rows: string[][] }
  const rowsOf = (list: TipTapNodeType | undefined) => {
    if (list?.type !== "bulletList" || !list.content?.length) return null
    const rows = list.content.map((li) => splitCells(plainText(li)))
    const width = rows[0].length
    return width >= 2 && rows.every((r) => r.length === width) ? rows : null
  }

  const out: Item[] = []
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]
    const headerText = node.type === "paragraph" ? plainText(node) : ""
    const headers = headerText.includes("|") ? splitCells(headerText) : null
    const nextRows = headers ? rowsOf(nodes[i + 1]) : null
    if (headers && nextRows && nextRows[0].length === headers.length) {
      out.push({ kind: "table", headers, rows: nextRows })
      i++
      continue
    }
    const ownRows = rowsOf(node)
    if (ownRows) {
      out.push({ kind: "table", headers: [], rows: ownRows })
      continue
    }
    out.push({ kind: "node", node })
  }
  return out
}

type SeedBlock =
  | { type: "heading"; text: string }
  | { type: "text"; text: string }
  | { type: "tip"; text: string }
  | { type: "example"; he: string; transliteration?: string; ru: string }
  | { type: "table"; headers: string[]; rows: string[][] }

function startsWithHebrew(text: string) {
  const firstLetter = text.match(/[א-תA-Za-zА-Яа-яЁё]/)?.[0]
  return !!firstLetter && /[א-ת]/.test(firstLetter)
}

function SeedBlockNode({ block }: { block: SeedBlock }) {
  switch (block.type) {
    case "heading":
      return <h2 data-lesson-heading className="mt-7 mb-2 scroll-mt-4 text-h3 font-normal leading-tight text-lx-text first:mt-0">{nikud(block.text)}</h2>

    case "text":
      return <p dir="auto" className="text-body text-lx-text/90 leading-relaxed">{nikud(block.text)}</p>

    case "tip":
      return (
        <div className="relative rounded-card border border-lx-sand/65 bg-[linear-gradient(160deg,#fbf1de,#efdcbb)] px-5 py-4 text-body leading-relaxed text-[#1d3b39] shadow-[0_14px_30px_rgba(2,16,19,0.35)]">
          <p className="mb-1 flex items-center gap-2 font-display text-title font-semibold text-[#173c3a]">
            <Lightbulb className="h-4 w-4 text-[#b8792f]" aria-hidden="true" /> Обрати внимание
          </p>
          {nikud(block.text)}
        </div>
      )

    case "example":
      return (
        <div data-example-he={block.he} data-example-ru={block.ru} className="space-y-1 rounded-card border border-lx-glow/30 bg-[linear-gradient(135deg,rgba(131,198,190,0.17),rgb(var(--lx-tint,8_52_55)/0.55))] px-5 py-3.5">
          <p className="hebrew-text text-[26px] font-medium leading-loose text-lx-text" dir="rtl">{nikud(block.he)}</p>
          {block.transliteration && (
            <p className="text-label italic text-lx-muted">{block.transliteration}</p>
          )}
          <p className="text-body text-lx-cream">{nikud(block.ru)}</p>
        </div>
      )

    case "table":
      return (
        <div className="overflow-x-auto rounded-card border border-lx-cream/20 bg-lx-deep/35 shadow-[inset_0_1px_0_rgba(255,245,229,0.06)]">
          <table className="w-full text-body">
            {block.headers.length > 0 && (
              <thead>
                <tr className="bg-lx-cream/5">
                  {block.headers.map((h, i) => (
                    <th key={i} className="px-4 py-2.5 text-start font-display text-title font-semibold text-lx-sand">{h}</th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {block.rows.map((row, ri) => (
                <tr key={ri} className="border-t border-lx-cream/10 bg-lx-glow/5 transition-colors odd:bg-lx-glow/10 hover:bg-lx-glow/16">
                  {row.map((cell, ci) => {
                    // Any cell can hold Hebrew (a word, an example, a corrected form); Russian ones stay left-to-right
                    const rtl = startsWithHebrew(cell)
                    return (
                      <td key={ci} className={`px-4 py-2.5 text-lx-text ${ci === 0 ? "font-semibold" : ""} ${rtl ? "hebrew-text text-[19px] leading-snug" : ""}`}
                        dir={rtl ? "rtl" : "ltr"}>
                        {rtl && cell.includes(" — ") ? (
                          <>
                            <span className="block">{nikud(cell.slice(0, cell.indexOf(" — ")))}</span>
                            <span className="block text-label font-normal text-lx-muted" dir="ltr">{nikud(cell.slice(cell.indexOf(" — ") + 3))}</span>
                          </>
                        ) : nikud(cell)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )

    default:
      return null
  }
}

type TipTapNodeType = {
  type?: string
  text?: string
  content?: TipTapNodeType[]
  attrs?: Record<string, unknown>
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>
}

/** The alignment the teacher chose; «left» is the editor's default, so the text keeps its own direction */
function alignOf(node: TipTapNodeType): React.CSSProperties | undefined {
  const a = node.attrs?.textAlign
  return a === "right" || a === "center" || a === "justify" ? { textAlign: a } : undefined
}

function TipTapNode({ node }: { node: TipTapNodeType }) {
  switch (node.type) {
    case "paragraph": {
      // An example line of an AI lesson: bold Hebrew, [reading], — translation
      const example = exampleOf(node)
      if (example) return <div className="my-2"><SeedBlockNode block={example} /></div>
      if (!node.content?.length) return null
      // dir="auto": a Hebrew paragraph runs right to left, a Russian one left to right (audit B-05)
      return <p dir="auto" style={alignOf(node)} className="my-2 text-body leading-relaxed text-lx-text/90">{node.content.map((n, i) => <TipTapNode key={i} node={n} />)}</p>
    }
    case "heading": {
      const level = (node.attrs?.level as number) ?? 1
      const children = node.content?.map((n, i) => <TipTapNode key={i} node={n} />)
      if (level === 1) return <h1 dir="auto" style={alignOf(node)} data-lesson-heading className="mt-8 mb-3 scroll-mt-4 text-h2 font-normal leading-tight text-lx-text first:mt-0">{children}</h1>
      if (level === 2) return <h2 dir="auto" style={alignOf(node)} data-lesson-heading className="mt-8 mb-3 scroll-mt-4 border-t border-lx-cream/12 pt-6 text-h3 font-normal leading-tight text-lx-text first:mt-0 first:border-0 first:pt-0">{children}</h2>
      return <h3 dir="auto" style={alignOf(node)} data-lesson-heading className="mt-5 mb-2 scroll-mt-4 text-title font-semibold leading-tight text-lx-sand">{children}</h3>
    }
    case "bulletList":
      return <ul className="my-2 list-disc space-y-1 pl-5 text-body leading-relaxed">{node.content?.map((n, i) => <TipTapNode key={i} node={n} />)}</ul>
    case "orderedList":
      return <ol className="my-2 list-decimal space-y-1 pl-5 text-body leading-relaxed">{node.content?.map((n, i) => <TipTapNode key={i} node={n} />)}</ol>
    case "listItem":
      return <li className="[&>p]:my-0">{node.content?.map((n, i) => <TipTapNode key={i} node={n} />)}</li>
    case "blockquote":
      // Reaches the page only when the teacher looks at the lesson
      if (isTeacherNote(node)) {
        return (
          <div className="not-prose my-3 rounded-chip border border-dashed border-border bg-muted/40 px-4 py-2.5 text-small leading-relaxed text-muted-foreground">
            {node.content?.map((n, i) => <TipTapNode key={i} node={n} />)}
            <span className="mt-1 block text-label opacity-70">Ученик этого не видит</span>
          </div>
        )
      }
      return (
        <div className="not-prose my-4 relative rounded-card border border-lx-sand/65 bg-[linear-gradient(160deg,#fbf1de,#efdcbb)] px-5 py-4 text-body leading-relaxed text-[#1d3b39] shadow-[0_14px_30px_rgba(2,16,19,0.35)] [&_p]:my-0 [&_p]:text-body [&_p]:text-inherit [&_li]:text-inherit [&_strong]:text-[#0f2f2d]">
          <Pin aria-hidden="true" className="absolute -top-2.5 start-4 h-5 w-5 rotate-[-18deg] fill-[#d8806d] text-[#9c4d3f]" />
          {node.content?.map((n, i) => <TipTapNode key={i} node={n} />)}
        </div>
      )
    case "hardBreak":
      return <br />
    case "text": {
      let el: React.ReactNode = nikud(node.text ?? "")
      if (node.marks) {
        for (const mark of node.marks) {
          if (mark.type === "bold") el = <strong>{el}</strong>
          if (mark.type === "italic") el = <em>{el}</em>
          if (mark.type === "underline") el = <u>{el}</u>
          if (mark.type === "strike") el = <s>{el}</s>
          if (mark.type === "highlight") el = <mark>{el}</mark>
          if (mark.type === "code") el = <code>{el}</code>
        }
      }
      return <>{el}</>
    }
    default:
      return null
  }
}
