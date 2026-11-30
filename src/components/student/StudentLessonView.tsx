"use client"

import { useState, useCallback } from "react"
import type { ExerciseData } from "@/types/exercise"
import ExerciseEngine from "@/components/exercise/ExerciseEngine"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { getLevelLabel, cn } from "@/lib/utils"
import { ChevronRight, BookOpen, CheckCircle2, Eye, CreditCard } from "lucide-react"
import { completeLessonAttempt } from "@/server/actions/lessons"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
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

interface Props {
  lesson: LessonData
  isPreview?: boolean
  lessonAttemptId?: string
}

export default function StudentLessonView({ lesson, isPreview = false, lessonAttemptId }: Props) {
  const router = useRouter()
  const [tab, setTab] = useState<"lesson" | "exercises" | "flashcards">("lesson")
  const [currentExIdx, setCurrentExIdx] = useState(0)
  const [completedExercises, setCompletedExercises] = useState<Set<number>>(new Set())
  const [scores, setScores] = useState<{ correct: number; total: number }>({ correct: 0, total: 0 })
  const [finished, setFinished] = useState(false)

  const exercises = lesson.exercises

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

  const allExercisesDone = exercises.length === 0 || completedExercises.size === exercises.length

  if (finished) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-foreground mb-2">Урок завершён!</h2>
          {scores.total > 0 && (
            <p className="text-muted-foreground mb-6">
              Результат упражнений: {scores.correct} из {scores.total} правильно
            </p>
          )}
          <Button onClick={() => router.push("/student/lessons")}>
            Вернуться к урокам
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border bg-card px-4 sm:px-6 py-4">
        <div className="max-w-3xl mx-auto">
          {isPreview && (
            <div className="flex items-center gap-2 mb-3 text-sm bg-blue-50 text-blue-700 border border-blue-200 rounded-lg px-3 py-2">
              <Eye className="w-4 h-4 shrink-0" />
              Предпросмотр — результаты не сохраняются
            </div>
          )}
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <Badge variant="secondary" className="text-xs">{getLevelLabel(lesson.level, "ru")}</Badge>
                {lesson.durationMinutes && (
                  <span className="text-xs text-muted-foreground">{lesson.durationMinutes} минут</span>
                )}
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-foreground">{lesson.titleRu}</h1>
              {lesson.titleHe && <p className="text-muted-foreground hebrew-text" dir="rtl">{lesson.titleHe}</p>}
              {lesson.descriptionRu && <p className="text-sm text-muted-foreground mt-1">{lesson.descriptionRu}</p>}
            </div>
          </div>

          {(exercises.length > 0 || lesson.flashcards.length > 0) && (
            <div className="flex gap-1 mt-4 overflow-x-auto pb-0.5">
              <button
                onClick={() => setTab("lesson")}
                className={cn(
                  "px-3 sm:px-4 py-2 text-sm rounded-lg transition-colors whitespace-nowrap shrink-0",
                  tab === "lesson" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )}
              >
                <BookOpen className="w-4 h-4 inline mr-1.5" />
                Материал
              </button>
              {exercises.length > 0 && (
                <button
                  onClick={() => setTab("exercises")}
                  className={cn(
                    "px-3 sm:px-4 py-2 text-sm rounded-lg transition-colors whitespace-nowrap shrink-0",
                    tab === "exercises" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  Упражнения
                  <span className="ml-1.5 text-xs bg-background/20 rounded-full px-1.5 py-0.5">
                    {completedExercises.size}/{exercises.length}
                  </span>
                </button>
              )}
              {lesson.flashcards.length > 0 && (
                <button
                  onClick={() => setTab("flashcards")}
                  className={cn(
                    "px-3 sm:px-4 py-2 text-sm rounded-lg transition-colors whitespace-nowrap shrink-0",
                    tab === "flashcards" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  <CreditCard className="w-4 h-4 inline mr-1.5" />
                  Карточки
                  <span className="ml-1.5 text-xs bg-background/20 rounded-full px-1.5 py-0.5">
                    {lesson.flashcards.length}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {tab === "lesson" && (
          <div>
            {/* TipTap content rendered as HTML */}
            {lesson.content ? (
              <LessonContent content={lesson.content} />
            ) : (
              <p className="text-muted-foreground italic">Содержание урока не добавлено</p>
            )}

            {exercises.length > 0 && (
              <div className="mt-8 pt-6 border-t border-border">
                <Button onClick={() => setTab("exercises")} className="w-full">
                  Перейти к упражнениям
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            )}

            {exercises.length === 0 && (
              <div className="mt-8 pt-6 border-t border-border">
                <Button onClick={handleFinishLesson} className="w-full">
                  Завершить урок
                  <CheckCircle2 className="w-4 h-4 ml-2" />
                </Button>
              </div>
            )}
          </div>
        )}

        {tab === "flashcards" && (
          <div className="space-y-4">
            <div>
              <h2 className="font-semibold text-foreground">Карточки для запоминания</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Нажмите на карточку, чтобы увидеть перевод
              </p>
            </div>
            <FlashcardStudyClient cards={lesson.flashcards} />
          </div>
        )}

        {tab === "exercises" && (
          <div className="space-y-6">
            {/* Progress indicator */}
            {exercises.length > 1 && (
              <div className="flex gap-1.5">
                {exercises.map((_, i) => (
                  <div
                    key={i}
                    className={cn(
                      "h-1.5 flex-1 rounded-full transition-all",
                      completedExercises.has(i) ? "bg-green-500" : i === currentExIdx ? "bg-primary" : "bg-muted"
                    )}
                  />
                ))}
              </div>
            )}

            {/* Current exercise — key forces remount on exercise change, resetting state */}
            {exercises[currentExIdx] && (
              <ExerciseEngine
                key={exercises[currentExIdx].id}
                exercise={exercises[currentExIdx]}
                isPreview={isPreview}
                lessonAttemptId={lessonAttemptId}
                onComplete={(result) => handleExerciseComplete(currentExIdx, result)}
                showNext={currentExIdx < exercises.length - 1}
                onNext={() => setCurrentExIdx((i) => i + 1)}
              />
            )}

            {/* Navigation */}
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentExIdx((i) => Math.max(0, i - 1))}
                disabled={currentExIdx === 0}
              >
                Назад
              </Button>
              <span className="text-sm text-muted-foreground">
                {currentExIdx + 1} / {exercises.length}
              </span>
              {currentExIdx < exercises.length - 1 ? (
                <Button
                  size="sm"
                  onClick={() => setCurrentExIdx((i) => i + 1)}
                  disabled={!completedExercises.has(currentExIdx)}
                >
                  Далее <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={handleFinishLesson}
                  disabled={!allExercisesDone && !isPreview}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  Завершить <CheckCircle2 className="w-4 h-4 ml-1" />
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// Render lesson content — supports both TipTap JSON and custom seed block format
function LessonContent({ content }: { content: unknown }) {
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
        {doc.content.map((node, i) => <TipTapNode key={i} node={node as TipTapNodeType} />)}
      </div>
    )
  }

  return null
}

type SeedBlock =
  | { type: "heading"; text: string }
  | { type: "text"; text: string }
  | { type: "tip"; text: string }
  | { type: "example"; he: string; transliteration?: string; ru: string }
  | { type: "table"; headers: string[]; rows: string[][] }

function SeedBlockNode({ block }: { block: SeedBlock }) {
  switch (block.type) {
    case "heading":
      return <h2 className="text-lg font-bold text-foreground mt-6 mb-2 first:mt-0">{block.text}</h2>

    case "text":
      return <p className="text-sm text-foreground leading-relaxed">{block.text}</p>

    case "tip":
      return (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
          💡 {block.text}
        </div>
      )

    case "example":
      return (
        <div className="bg-muted/50 rounded-lg px-4 py-3 space-y-1">
          <p className="text-xl font-medium hebrew-text leading-loose" dir="rtl">{block.he}</p>
          {block.transliteration && (
            <p className="text-xs text-muted-foreground italic">{block.transliteration}</p>
          )}
          <p className="text-sm text-foreground">{block.ru}</p>
        </div>
      )

    case "table":
      return (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50">
                {block.headers.map((h, i) => (
                  <th key={i} className="px-3 py-2 text-left font-medium text-foreground text-xs uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, ri) => (
                <tr key={ri} className="border-t border-border hover:bg-muted/30 transition-colors">
                  {row.map((cell, ci) => (
                    <td key={ci} className={`px-3 py-2 text-foreground ${ci === 0 ? "font-semibold text-base hebrew-text" : ""}`}
                      dir={ci === 0 ? "rtl" : "ltr"}>
                      {cell}
                    </td>
                  ))}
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
    case "paragraph":
      return <p>{node.content?.map((n, i) => <TipTapNode key={i} node={n} />)}</p>
    case "heading": {
      const level = (node.attrs?.level as number) ?? 1
      const children = node.content?.map((n, i) => <TipTapNode key={i} node={n} />)
      if (level === 1) return <h1>{children}</h1>
      if (level === 2) return <h2>{children}</h2>
      return <h3>{children}</h3>
    }
    case "bulletList":
      return <ul>{node.content?.map((n, i) => <TipTapNode key={i} node={n} />)}</ul>
    case "orderedList":
      return <ol>{node.content?.map((n, i) => <TipTapNode key={i} node={n} />)}</ol>
    case "listItem":
      return <li>{node.content?.map((n, i) => <TipTapNode key={i} node={n} />)}</li>
    case "blockquote":
      return <blockquote>{node.content?.map((n, i) => <TipTapNode key={i} node={n} />)}</blockquote>
    case "hardBreak":
      return <br />
    case "text": {
      let el: React.ReactNode = node.text ?? ""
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
