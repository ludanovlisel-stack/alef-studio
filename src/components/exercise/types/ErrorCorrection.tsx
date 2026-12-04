"use client"

import { useState } from "react"
import type { ErrorCorrectionContent, ErrorCorrectionAnswer } from "@/types/exercise"
import { sameAnswer } from "@/lib/exercise-check"
import { cn } from "@/lib/utils"

interface Props {
  content: ErrorCorrectionContent
  correctAnswer: ErrorCorrectionAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  userAnswer?: ErrorCorrectionAnswer
  disabled?: boolean
}

export default function ErrorCorrection({ content, correctAnswer, onAnswer, showResult, userAnswer, disabled }: Props) {
  const [value, setValue] = useState(userAnswer?.correction ?? "")

  const isCorrect = showResult &&
    [correctAnswer.correction, ...(correctAnswer.alternatives ?? [])].some((a) => sameAnswer(value, a))

  return (
    <div className="space-y-4">
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-xs text-muted-foreground mb-1">Текст с ошибкой:</p>
        <p className="hebrew-text text-lg font-medium text-foreground" dir="rtl">{content.text}</p>
        {content.hint && <p className="text-xs text-muted-foreground mt-2 italic">{content.hint}</p>}
      </div>

      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Введите исправленный вариант:</p>
        <input
          type="text"
          value={value}
          onChange={(e) => { setValue(e.target.value); onAnswer({ correction: e.target.value }) }}
          disabled={disabled || !!showResult}
          dir="rtl"
          className={cn(
            "w-full px-3 py-2.5 border rounded-lg text-base hebrew-text text-right",
            "focus:outline-none focus:ring-1 focus:ring-ring",
            showResult && isCorrect && "border-green-500 bg-green-50 text-green-800",
            showResult && !isCorrect && "border-red-400 bg-red-50 text-red-800",
            !showResult && "border-input bg-background"
          )}
        />
      </div>

      {showResult && !isCorrect && (
        <div className="text-sm text-muted-foreground">
          <span className="font-medium">Правильно: </span>
          <span className="hebrew-text" dir="rtl">{correctAnswer.correction}</span>
        </div>
      )}
    </div>
  )
}
