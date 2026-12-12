"use client"

import { useState, useCallback } from "react"
import type { ExerciseData } from "@/types/exercise"
import { submitExerciseAttempt } from "@/server/actions/exercises"
import { checkAnswer } from "@/lib/exercise-check"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { EXERCISE_TYPE_LABELS } from "@/types/exercise"
import { CheckCircle2, XCircle, ChevronRight, Send } from "lucide-react"
import { cn } from "@/lib/utils"
import SingleChoice from "./types/SingleChoice"
import MultipleChoice from "./types/MultipleChoice"
import FillBlank from "./types/FillBlank"
import Matching from "./types/Matching"
import DragOrder from "./types/DragOrder"
import Translate from "./types/Translate"
import ErrorCorrection from "./types/ErrorCorrection"
import VerbForm from "./types/VerbForm"
import LetterExercise from "./types/LetterExercise"
import VowelExercise from "./types/VowelExercise"
import Dialogue from "./types/Dialogue"
import Written from "./types/Written"
import SentenceBuild from "./types/SentenceBuild"
import Listening from "./types/Listening"
import Speak from "./types/Speak"
import { nikud } from "@/components/ui/nikud-text"

interface ExerciseEngineProps {
  exercise: ExerciseData
  isPreview?: boolean
  lessonAttemptId?: string
  /** pending: a written answer that waits for the teacher (not right or wrong yet) */
  onComplete?: (result: { isCorrect: boolean; score: number; pending?: boolean; answer?: unknown }) => void
  showNext?: boolean
  onNext?: () => void
  /** Generated practice tasks are not stored in the DB: check them in the browser */
  localCheck?: boolean
}

export default function ExerciseEngine({
  exercise,
  isPreview = false,
  lessonAttemptId,
  onComplete,
  showNext,
  onNext,
  localCheck = false,
}: ExerciseEngineProps) {
  // An answer given before a reload is shown again, with its result (audit B-06)
  const [userAnswer, setUserAnswer] = useState<unknown>(exercise.previous?.answer ?? null)
  const [result, setResult] = useState<{ isCorrect: boolean; score: number; pending?: boolean; explanation?: string | null } | null>(
    exercise.previous
      ? { isCorrect: exercise.previous.isCorrect, score: exercise.previous.score, pending: exercise.previous.pending, explanation: exercise.explanation }
      : null,
  )
  // A student's page carries an emptied answer key; the real one arrives with the result (audit B-03)
  const [answerKey, setAnswerKey] = useState<unknown>(exercise.correctAnswer)
  const [submitting, setSubmitting] = useState(false)

  const handleAnswer = useCallback((ans: unknown) => {
    setUserAnswer(ans)
  }, [])

  async function handleSubmit() {
    if (userAnswer === null) {
      toast.error("Выберите или введите ответ")
      return
    }

    if (localCheck) {
      const r = checkAnswer(exercise.type, exercise.content as never, exercise.correctAnswer as never, userAnswer)
      setResult({ ...r, explanation: exercise.explanation })
      onComplete?.({ ...r, answer: userAnswer })
      return
    }

    setSubmitting(true)
    const res = await submitExerciseAttempt({
      exerciseId: exercise.id,
      answer: userAnswer,
      isPreview,
      lessonAttemptId,
    })

    if (res.success && res.data) {
      if (res.data.correctAnswer !== undefined) setAnswerKey(res.data.correctAnswer)
      // A repeated answer shows the first one, which is what counts
      if ("repeated" in res.data && res.data.repeated) setUserAnswer(res.data.answer)
      setResult({
        isCorrect: res.data.isCorrect,
        score: res.data.score,
        pending: res.data.pending,
        explanation: res.data.explanation,
      })
      onComplete?.({ isCorrect: res.data.isCorrect, score: res.data.score, pending: res.data.pending })
    } else {
      toast.error(res.error ?? "Ошибка при сохранении ответа")
    }
    setSubmitting(false)
  }

  const sharedProps = {
    content: exercise.content as never,
    correctAnswer: answerKey as never,
    onAnswer: handleAnswer,
    showResult: !!result,
    userAnswer: userAnswer as never,
    disabled: submitting,
  }

  function renderExercise() {
    const key = exercise.id
    switch (exercise.type) {
      case "SINGLE_CHOICE":    return <SingleChoice    key={key} {...sharedProps} />
      case "MULTIPLE_CHOICE":  return <MultipleChoice  key={key} {...sharedProps} />
      case "FILL_BLANK":       return <FillBlank        key={key} {...sharedProps} />
      case "MATCHING":         return <Matching         key={key} {...sharedProps} />
      case "DRAG_ORDER":       return <DragOrder        key={key} {...sharedProps} />
      case "TRANSLATE":        return <Translate        key={key} {...sharedProps} />
      case "ERROR_CORRECTION": return <ErrorCorrection  key={key} {...sharedProps} />
      case "VERB_FORM":        return <VerbForm         key={key} {...sharedProps} />
      case "LETTER_EXERCISE":  return <LetterExercise   key={key} {...sharedProps} />
      case "VOWEL_EXERCISE":   return <VowelExercise    key={key} {...sharedProps} />
      case "DIALOGUE":         return <Dialogue         key={key} {...sharedProps} exerciseId={exercise.id} />
      case "WRITTEN":          return <Written          key={key} {...sharedProps} />
      case "SENTENCE_BUILD":   return <SentenceBuild    key={key} {...sharedProps} />
      case "LISTENING":        return <Listening        key={key} {...sharedProps} />
      case "SPEAK":            return <Speak            key={key} {...sharedProps} />
      default:                 return null
    }
  }

  return (
    <div className="overflow-hidden rounded-card border border-lx-cream/16 bg-lx-deep/32">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-lx-cream/10 px-5 py-3.5">
        <div>
          {exercise.titleRu && (
            <h3 className="text-title font-normal leading-tight text-lx-text">{nikud(exercise.titleRu)}</h3>
          )}
          <p className="mt-0.5 text-label text-lx-muted">
            {EXERCISE_TYPE_LABELS[exercise.type]}
          </p>
        </div>
        {isPreview && (
          <span className="shrink-0 rounded-full border border-lx-sand/50 px-2.5 py-0.5 text-label font-semibold text-lx-sand">
            Предпросмотр
          </span>
        )}
        {exercise.durationSeconds && (
          <span className="shrink-0 text-label text-lx-muted">
            ~{Math.ceil(exercise.durationSeconds / 60)} мин
          </span>
        )}
      </div>

      {/* Body */}
      <div className="p-4 sm:p-5">
        {exercise.instructions && (
          <p className="mb-4 text-small italic text-lx-cream/85">{nikud(exercise.instructions)}</p>
        )}

        {renderExercise() ?? (
          <p className="text-lx-muted text-small">Тип упражнения не поддерживается</p>
        )}
      </div>

      {/* Footer — result & actions */}
      <div className="border-t border-lx-cream/10 px-4 py-4 sm:px-5">
        {result ? (
          <div className="space-y-3">
            <div role="status" className={cn(
              "flex items-center gap-2.5 rounded-full border px-4 py-2.5 text-body font-semibold text-lx-text",
              result.pending
                ? "border-lx-sand/50 bg-lx-sand/12"
                : result.isCorrect
                ? "border-lx-glow/55 bg-lx-teal/35"
                : "border-lx-coral/60 bg-lx-coral/14"
            )}>
              {result.pending ? (
                <><Send className="h-5 w-5 text-lx-sand" /> Ответ сохранён — его проверит преподаватель</>
              ) : result.isCorrect ? (
                <><CheckCircle2 className="h-5 w-5 text-lx-glow" /> Верно! +{result.score} очков</>
              ) : (
                <><XCircle className="h-5 w-5 text-lx-coral" /> {exercise.type === "SPEAK" ? `Узнано ${result.score}% фразы — потренируйтесь ещё` : "Неправильно"}</>
              )}
            </div>
            {result.explanation && (
              <p className="text-small text-lx-cream/85">{nikud(result.explanation)}</p>
            )}
            {showNext && onNext && (
              <Button onClick={onNext} paw>
                Следующее упражнение
                <ChevronRight className="rtl:-scale-x-100" />
              </Button>
            )}
          </div>
        ) : (
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={userAnswer === null}
            loading={submitting}
            paw
            className="w-full sm:w-auto sm:px-8"
          >
            Проверить
          </Button>
        )}
      </div>
    </div>
  )
}
