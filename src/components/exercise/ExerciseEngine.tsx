"use client"

import { useState, useCallback } from "react"
import type { ExerciseData, ExerciseType } from "@/types/exercise"
import { submitExerciseAttempt } from "@/server/actions/exercises"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { EXERCISE_TYPE_LABELS } from "@/types/exercise"
import { CheckCircle2, XCircle, Loader2, ChevronRight } from "lucide-react"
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

interface ExerciseEngineProps {
  exercise: ExerciseData
  isPreview?: boolean
  lessonAttemptId?: string
  onComplete?: (result: { isCorrect: boolean; score: number }) => void
  showNext?: boolean
  onNext?: () => void
}

export default function ExerciseEngine({
  exercise,
  isPreview = false,
  lessonAttemptId,
  onComplete,
  showNext,
  onNext,
}: ExerciseEngineProps) {
  const [userAnswer, setUserAnswer] = useState<unknown>(null)
  const [result, setResult] = useState<{ isCorrect: boolean; score: number; explanation?: string | null } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleAnswer = useCallback((ans: unknown) => {
    setUserAnswer(ans)
  }, [])

  async function handleSubmit() {
    if (userAnswer === null) {
      toast.error("Выберите или введите ответ")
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
      setResult({
        isCorrect: res.data.isCorrect,
        score: res.data.score,
        explanation: res.data.explanation,
      })
      onComplete?.({ isCorrect: res.data.isCorrect, score: res.data.score })
    } else {
      toast.error(res.error ?? "Ошибка при сохранении ответа")
    }
    setSubmitting(false)
  }

  const sharedProps = {
    content: exercise.content as never,
    correctAnswer: exercise.correctAnswer as never,
    onAnswer: handleAnswer,
    showResult: !!result,
    userAnswer: userAnswer as never,
    disabled: submitting,
  }

  const typeMap: Record<ExerciseType, React.ReactNode> = {
    SINGLE_CHOICE: <SingleChoice {...sharedProps} />,
    MULTIPLE_CHOICE: <MultipleChoice {...sharedProps} />,
    FILL_BLANK: <FillBlank {...sharedProps} />,
    MATCHING: <Matching {...sharedProps} />,
    DRAG_ORDER: <DragOrder {...sharedProps} />,
    TRANSLATE: <Translate {...sharedProps} />,
    ERROR_CORRECTION: <ErrorCorrection {...sharedProps} />,
    VERB_FORM: <VerbForm {...sharedProps} />,
    LETTER_EXERCISE: <LetterExercise {...sharedProps} />,
    VOWEL_EXERCISE: <VowelExercise {...sharedProps} />,
    DIALOGUE: <Dialogue {...sharedProps} />,
    WRITTEN: <Written {...sharedProps} />,
    SENTENCE_BUILD: <SentenceBuild {...sharedProps} />,
    LISTENING: <Listening {...sharedProps} />,
  }

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3 border-b border-border bg-muted/20 flex items-center justify-between">
        <div>
          {exercise.titleRu && (
            <h3 className="font-medium text-foreground text-sm">{exercise.titleRu}</h3>
          )}
          <p className="text-xs text-muted-foreground">
            {EXERCISE_TYPE_LABELS[exercise.type]}
          </p>
        </div>
        {isPreview && (
          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
            Предпросмотр
          </span>
        )}
        {exercise.durationSeconds && (
          <span className="text-xs text-muted-foreground">
            ~{Math.ceil(exercise.durationSeconds / 60)} мин
          </span>
        )}
      </div>

      {/* Body */}
      <div className="p-5">
        {exercise.instructions && (
          <p className="text-sm text-muted-foreground mb-4 italic">{exercise.instructions}</p>
        )}

        {typeMap[exercise.type] ?? (
          <p className="text-muted-foreground text-sm">Тип упражнения не поддерживается</p>
        )}
      </div>

      {/* Footer — result & actions */}
      <div className="px-5 py-4 border-t border-border">
        {result ? (
          <div className="space-y-3">
            <div className={cn(
              "flex items-center gap-2 text-sm font-medium",
              result.isCorrect ? "text-green-700" : "text-red-600"
            )}>
              {result.isCorrect ? (
                <><CheckCircle2 className="w-4 h-4" /> Правильно! +{result.score} очков</>
              ) : (
                <><XCircle className="w-4 h-4" /> Неправильно</>
              )}
            </div>
            {result.explanation && (
              <p className="text-sm text-muted-foreground">{result.explanation}</p>
            )}
            {showNext && onNext && (
              <Button size="sm" onClick={onNext}>
                Следующее упражнение
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            )}
          </div>
        ) : (
          <Button
            onClick={handleSubmit}
            disabled={submitting || userAnswer === null}
            size="sm"
          >
            {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Проверить
          </Button>
        )}
      </div>
    </div>
  )
}
