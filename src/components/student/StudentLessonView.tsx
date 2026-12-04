"use client"

import { useState, useCallback, useEffect, useMemo, useRef } from "react"
import Link from "next/link"
import type { ExerciseData } from "@/types/exercise"
import ExerciseEngine from "@/components/exercise/ExerciseEngine"
import { getLevelLabel, cn } from "@/lib/utils"
import {
  ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Circle, Eye, Layers, ListChecks, ListTree,
  NotebookPen, Send, X,
} from "lucide-react"
import { isTeacherNote } from "@/lib/teacher-notes"
import { completeLessonAttempt } from "@/server/actions/lessons"
import { toast } from "sonner"
import { nikud } from "@/components/ui/nikud-text"
import { EmptyState, IconButton, LessonItem, PanelHeader, SegmentedControl } from "@/components/ds"
import { FlashcardStudyClient } from "./FlashcardStudyClient"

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
  /** Open straight on the exercises or the flashcards (links from the dashboard) */
  initialBlock?: "exercises" | "flashcards"
  /** «Показать ученику»: the teacher's shared screen. Nothing is saved, the text size is hers */
  show?: { zoom: number; controls: React.ReactNode }
}

type Block = "lesson" | "exercises" | "flashcards"

const BLOCK_LABEL: Record<Block, string> = { lesson: "Материал", exercises: "Упражнения", flashcards: "Карточки" }

export default function StudentLessonView({ lesson, isPreview = false, lessonAttemptId, notes = [], initialBlock, show }: Props) {
  const [tab, setTab] = useState<Block>(() =>
    (initialBlock === "exercises" && lesson.exercises.length > 0) || (initialBlock === "flashcards" && lesson.flashcards.length > 0)
      ? initialBlock : "lesson")
  const canvasRef = useRef<HTMLDivElement>(null)
  const [currentExIdx, setCurrentExIdx] = useState(0)
  const [completedExercises, setCompletedExercises] = useState<Set<number>>(new Set())
  const [scores, setScores] = useState<{ correct: number; total: number }>({ correct: 0, total: 0 })
  const [finished, setFinished] = useState(false)
  // Contents and notes slide over the lesson, so the lesson itself keeps the whole screen
  const [sheetOpen, setSheetOpen] = useState(false)

  const exercises = lesson.exercises

  useEffect(() => {
    if (!sheetOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSheetOpen(false) }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [sheetOpen])

  const handleExerciseComplete = useCallback((idx: number, result: { isCorrect: boolean; score: number }) => {
    setCompletedExercises((prev) => new Set([...prev, idx]))
    setScores((prev) => ({
      correct: prev.correct + (result.isCorrect ? 1 : 0),
      total: prev.total + 1,
    }))
  }, [])

  async function handleFinishLesson() {
    if (!isPreview && lessonAttemptId) {
      const result = await completeLessonAttempt(lessonAttemptId, scores.correct, scores.total)
      if (!result.success) {
        toast.error("Не удалось сохранить результат")
        return
      }
    }
    setFinished(true)
  }

  // On the shared screen the lesson can be gone through again from the start
  function restart() {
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

  return (
    <>
      {/* ---------- Lesson canvas ---------- */}
      <section className={show ? "flex h-dvh flex-col overflow-hidden bg-surface" : "flex h-[calc(100dvh-6.5rem)] flex-col overflow-hidden rounded-[24px] bg-surface md:h-[calc(100dvh-2.6rem)]"} aria-label="Урок">
        <header className="flex items-start justify-between gap-3 px-5 pb-3 pt-4 sm:px-7 sm:pt-5">
          <div className="min-w-0">
            <p className="text-xs text-ink-2">
              {finished ? "Урок завершён" : `Блок ${blockIdx + 1} из ${blocks.length} · ${BLOCK_LABEL[tab]}`}
              {" · "}{getLevelLabel(lesson.level, "ru")}
              {lesson.durationMinutes ? ` · ${lesson.durationMinutes} мин` : ""}
            </p>
            <h1 className="mt-0.5 text-[24px] font-normal leading-tight tracking-[-0.035em] text-ink sm:text-[28px]">{lesson.titleRu}</h1>
            {lesson.titleHe && <p className="hebrew-text text-ink-2" dir="rtl">{lesson.titleHe}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-label="Содержание и заметки"
              title="Содержание и заметки"
              className="ds-press inline-flex h-10 items-center gap-2 rounded-full border border-line px-3 text-sm font-medium text-ink hover:bg-neutral-soft sm:px-4"
            >
              <ListTree className="h-[18px] w-[18px]" strokeWidth={1.75} />
              <span className="hidden sm:inline">Содержание</span>
            </button>
            {show ? show.controls : <IconButton label="Закрыть урок" icon={X} href="/student/lessons" tone="ghost" className="border border-line" />}
          </div>
        </header>

        {isPreview && !show && (
          <div className="mx-5 mb-2 flex items-center gap-2 rounded-full bg-mint px-4 py-2 text-xs font-medium text-ink sm:mx-7">
            <Eye className="h-4 w-4 shrink-0" />
            Предпросмотр — результаты не сохраняются
          </div>
        )}

        <div ref={canvasRef} className="min-h-0 flex-1 overflow-y-auto scrollbar-thin px-5 pb-6 sm:px-7">
          <div className={show ? "mx-auto max-w-5xl" : "mx-auto max-w-3xl"}>
          {/* On the shared screen the width is limited outside the zoom, so bigger text wraps instead of running off */}
          <div style={show ? { zoom: show.zoom } : undefined}>
            {finished ? (
              <div className="flex flex-col items-center py-14 text-center">
                <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-mint">
                  <CheckCircle2 className="h-7 w-7 text-ink" strokeWidth={1.75} />
                </span>
                <h2 className="text-[26px] font-normal tracking-[-0.035em] text-ink">Урок завершён</h2>
                {scores.total > 0 && (
                  <p className="mt-1 text-sm text-ink-2">Упражнения: {scores.correct} из {scores.total} правильно</p>
                )}
                {show ? (
                  <button type="button" onClick={restart} className="ds-press mt-6 inline-flex h-11 items-center rounded-full bg-ink px-6 text-sm font-medium text-white hover:bg-ink-hover">
                    Пройти урок ещё раз
                  </button>
                ) : (
                  <Link href="/student/lessons" className="ds-press mt-6 inline-flex h-11 items-center rounded-full bg-ink px-6 text-sm font-medium text-white hover:bg-ink-hover">
                    Вернуться к урокам
                  </Link>
                )}
              </div>
            ) : tab === "lesson" ? (
              lesson.content ? (
                <>
                  {lesson.descriptionRu && <p className="mb-4 text-[15px] leading-relaxed text-ink-2">{lesson.descriptionRu}</p>}
                  <LessonContent content={lesson.content} />
                </>
              ) : (
                <p className="py-10 text-center text-sm italic text-ink-2">Содержание урока не добавлено</p>
              )
            ) : tab === "flashcards" ? (
              <div className="space-y-4 pt-1">
                <p className="text-sm text-ink-2">Нажмите на карточку, чтобы увидеть перевод</p>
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
                          completedExercises.has(i) ? "bg-ink" : i === currentExIdx ? "bg-ink-3" : "bg-neutral-soft",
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
                    // The teacher's screen checks answers right in the browser: nothing goes to the student's results
                    localCheck={!!show}
                    lessonAttemptId={lessonAttemptId}
                    onComplete={(result) => handleExerciseComplete(currentExIdx, result)}
                    showNext={currentExIdx < exercises.length - 1}
                    onNext={() => setCurrentExIdx((i) => i + 1)}
                  />
                )}
              </div>
            )}
          </div>
          </div>
        </div>

        {!finished && (
          <footer className="flex flex-wrap items-center gap-3 border-t border-neutral-soft px-5 py-3 sm:px-7">
            {back ? (
              <button type="button" onClick={back.onClick} className="ds-press inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink hover:bg-neutral-soft">
                <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> {back.label}
              </button>
            ) : null}
            <div className="flex min-w-[120px] flex-1 items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-soft" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100} aria-label="Прогресс урока">
                <div className="h-full rounded-full bg-ink transition-[width] duration-300" style={{ width: `${Math.max(3, progressPct)}%` }} />
              </div>
              <span className="text-xs font-medium tabular-nums text-ink-2">
                {tab === "exercises" ? `${currentExIdx + 1} / ${exercises.length}` : `${progressPct}%`}
              </span>
            </div>
            {next && (
              <button
                type="button"
                onClick={next.onClick}
                disabled={next.disabled}
                className="ds-press inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-white hover:bg-ink-hover disabled:opacity-40"
              >
                {next.label}
                {next.finish ? <CheckCircle2 className="h-4 w-4" /> : <ArrowRight className="h-4 w-4 rtl:rotate-180" />}
              </button>
            )}
          </footer>
        )}
      </section>

      {sheetOpen && (
      <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Содержание урока">
        <button type="button" aria-label="Закрыть" className="absolute inset-0 bg-ink/30" onClick={() => setSheetOpen(false)} />
        <div className="absolute inset-y-0 end-0 flex w-[min(440px,100vw)] flex-col gap-1.5 overflow-y-auto scrollbar-thin bg-shell p-2 shadow-[var(--ds-shell-shadow)] md:inset-y-3 md:end-3 md:rounded-[28px]">
        {/* ---------- Lesson contents ---------- */}
        <section className="flex flex-col rounded-[24px] bg-panel-lilac p-4 sm:p-5" aria-label="Содержание урока">
          <PanelHeader
            title="Содержание урока"
            subtitle={`${blocks.length} ${blocks.length === 1 ? "блок" : "блока"} · ${getLevelLabel(lesson.level, "ru")}`}
            action={<IconButton label="Закрыть" icon={X} onClick={() => setSheetOpen(false)} />}
          />
          {blocks.length > 1 && (
            <div className="mt-3">
              <SegmentedControl
                value={tab}
                onChange={openBlock}
                options={blocks.map((b) => ({
                  value: b,
                  label: b === "exercises" ? `${BLOCK_LABEL[b]} ${completedExercises.size}/${exercises.length}` : BLOCK_LABEL[b],
                }))}
              />
            </div>
          )}
          <div className="mt-3 flex flex-col gap-1.5">
            {tab === "lesson" && (sections.length ? sections.map((s, i) => (
              <LessonItem key={i} title={nikud(s)} subtitle={`Раздел ${i + 1}`} icon={BookOpen} onClick={() => goToSection(i)} />
            )) : (
              <LessonItem title="Материал урока" subtitle={lesson.descriptionRu ?? "Теория и примеры"} icon={BookOpen} active onClick={() => { openBlock("lesson"); setSheetOpen(false) }} />
            ))}
            {tab === "exercises" && exercises.map((ex, i) => (
              <LessonItem
                key={ex.id}
                title={nikud(ex.titleRu ?? `Упражнение ${i + 1}`)}
                subtitle={completedExercises.has(i) ? "Выполнено" : `Упражнение ${i + 1}`}
                icon={completedExercises.has(i) ? CheckCircle2 : Circle}
                active={i === currentExIdx}
                disabled={!canOpenExercise(i)}
                onClick={() => { setCurrentExIdx(i); openBlock("exercises"); setSheetOpen(false) }}
              />
            ))}
            {tab === "flashcards" && lesson.flashcards.map((c) => (
              <LessonItem
                key={c.id}
                title={<span className="font-hebrew" dir="rtl">{c.wordHeVowels || c.wordHe}</span>}
                subtitle={c.translationRu}
                icon={Layers}
                onClick={() => { openBlock("flashcards"); setSheetOpen(false) }}
              />
            ))}
          </div>
        </section>

        {/* ---------- Notes & results ---------- */}
        {!show && (
        <section className="flex flex-col rounded-[24px] bg-surface p-5" aria-label="Заметки и результаты">
          <PanelHeader
            title="Заметки к уроку"
            subtitle={isPreview ? "В предпросмотре заметки не показываются" : "Ваши заметки и комментарии преподавателя"}
            action={<IconButton label="Все заметки" icon={NotebookPen} href="/student/notes" tone="ghost" className="border border-line" />}
          />
          <div className="mt-3 flex flex-wrap gap-1.5">
            {exercises.length > 0 && (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-neutral-soft px-3 text-xs font-medium text-ink">
                <ListChecks className="h-3.5 w-3.5" /> Упражнения {completedExercises.size}/{exercises.length}
              </span>
            )}
            {scores.total > 0 && (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-mint px-3 text-xs font-medium text-ink">
                <CheckCircle2 className="h-3.5 w-3.5" /> Верно {scores.correct} из {scores.total}
              </span>
            )}
            {lesson.flashcards.length > 0 && (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-powder px-3 text-xs font-medium text-ink">
                <Layers className="h-3.5 w-3.5" /> Карточек {lesson.flashcards.length}
              </span>
            )}
          </div>
          <div className="mt-3 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto scrollbar-thin pe-1">
            {notes.length === 0 ? (
              <EmptyState icon={NotebookPen} title="Заметок к этому уроку нет" text="Запишите вопрос преподавателю или то, что хочется повторить." />
            ) : notes.map((n) => (
              <div key={n.id} className={cn("flex items-start gap-2.5", !n.fromTeacher && "flex-row-reverse")}>
                <span className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold", n.fromTeacher ? "bg-course" : "bg-mint")}>
                  {n.fromTeacher ? "П" : "Я"}
                </span>
                <div className={cn("min-w-0 max-w-[85%]", !n.fromTeacher && "text-end")}>
                  <div className={cn(
                    "whitespace-pre-line rounded-[18px] px-3.5 py-2.5 text-start text-[13.5px] leading-snug text-ink",
                    n.fromTeacher ? "rounded-ss-[6px] bg-neutral-soft" : "rounded-se-[6px] bg-shell",
                  )}>
                    {nikud(n.text)}
                  </div>
                  <p className="mt-1 text-[11px] text-ink-3">{n.date}</p>
                </div>
              </div>
            ))}
          </div>
          <Link
            href="/student/notes"
            className="group mt-3 flex h-11 items-center gap-2 rounded-full border border-line ps-4 pe-1 text-sm text-ink-3 transition-colors hover:border-ink-3"
          >
            <span className="flex-1">Записать вопрос или заметку…</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-white group-hover:bg-ink-hover">
              <Send className="h-4 w-4" />
            </span>
          </Link>
        </section>
        )}
        </div>
      </div>
      )}
    </>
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
      return <h2 data-lesson-heading className="mt-6 mb-2 scroll-mt-4 text-[19px] font-medium tracking-[-0.02em] text-foreground first:mt-0">{nikud(block.text)}</h2>

    case "text":
      return <p className="text-sm text-foreground leading-relaxed">{nikud(block.text)}</p>

    case "tip":
      return (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
          💡 {nikud(block.text)}
        </div>
      )

    case "example":
      return (
        <div className="bg-muted/50 rounded-lg px-4 py-3 space-y-1">
          <p className="text-xl font-medium hebrew-text leading-loose" dir="rtl">{nikud(block.he)}</p>
          {block.transliteration && (
            <p className="text-xs text-muted-foreground italic">{block.transliteration}</p>
          )}
          <p className="text-sm text-foreground">{nikud(block.ru)}</p>
        </div>
      )

    case "table":
      return (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            {block.headers.length > 0 && (
              <thead>
                <tr className="bg-muted/50">
                  {block.headers.map((h, i) => (
                    <th key={i} className="px-3 py-2 text-left font-medium text-foreground text-xs uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {block.rows.map((row, ri) => (
                <tr key={ri} className="border-t border-border hover:bg-muted/30 transition-colors">
                  {row.map((cell, ci) => {
                    // Any cell can hold Hebrew (a word, an example, a corrected form); Russian ones stay left-to-right
                    const rtl = startsWithHebrew(cell)
                    return (
                      <td key={ci} className={`px-3 py-2 text-foreground ${ci === 0 ? "font-semibold text-base" : ""} ${rtl ? "hebrew-text" : ""}`}
                        dir={rtl ? "rtl" : "ltr"}>
                        {rtl && cell.includes(" — ") ? (
                          <>
                            <span className="block">{nikud(cell.slice(0, cell.indexOf(" — ")))}</span>
                            <span className="block text-xs font-normal text-muted-foreground" dir="ltr">{nikud(cell.slice(cell.indexOf(" — ") + 3))}</span>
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

function TipTapNode({ node }: { node: TipTapNodeType }) {
  switch (node.type) {
    case "paragraph": {
      // An example line of an AI lesson: bold Hebrew, [reading], — translation
      const example = exampleOf(node)
      if (example) return <div className="my-2"><SeedBlockNode block={example} /></div>
      if (!node.content?.length) return null
      return <p className="my-2 text-[15px] leading-relaxed text-foreground">{node.content.map((n, i) => <TipTapNode key={i} node={n} />)}</p>
    }
    case "heading": {
      const level = (node.attrs?.level as number) ?? 1
      const children = node.content?.map((n, i) => <TipTapNode key={i} node={n} />)
      if (level === 1) return <h1 data-lesson-heading className="mt-8 mb-3 scroll-mt-4 text-[22px] font-medium tracking-[-0.02em] text-foreground first:mt-0">{children}</h1>
      if (level === 2) return <h2 data-lesson-heading className="mt-8 mb-3 scroll-mt-4 border-t border-border pt-6 text-[19px] font-medium tracking-[-0.02em] text-foreground first:mt-0 first:border-0 first:pt-0">{children}</h2>
      return <h3 data-lesson-heading className="mt-5 mb-2 scroll-mt-4 text-[16px] font-medium text-foreground">{children}</h3>
    }
    case "bulletList":
      return <ul className="my-2 list-disc space-y-1 pl-5 text-[15px] leading-relaxed">{node.content?.map((n, i) => <TipTapNode key={i} node={n} />)}</ul>
    case "orderedList":
      return <ol className="my-2 list-decimal space-y-1 pl-5 text-[15px] leading-relaxed">{node.content?.map((n, i) => <TipTapNode key={i} node={n} />)}</ol>
    case "listItem":
      return <li className="[&>p]:my-0">{node.content?.map((n, i) => <TipTapNode key={i} node={n} />)}</li>
    case "blockquote":
      // Reaches the page only when the teacher looks at the lesson
      if (isTeacherNote(node)) {
        return (
          <div className="not-prose my-3 rounded-lg border border-dashed border-border bg-muted/40 px-4 py-2.5 text-[13px] leading-relaxed text-muted-foreground">
            {node.content?.map((n, i) => <TipTapNode key={i} node={n} />)}
            <span className="mt-1 block text-[11px] opacity-70">Ученик этого не видит</span>
          </div>
        )
      }
      return (
        <div className="not-prose my-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200 [&>p]:my-0 [&>p]:text-sm [&>p]:text-inherit">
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
