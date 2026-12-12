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
      <div className="bg-lx-coral/10 border border-lx-coral/40 rounded-card p-4">
        <p className="text-label text-lx-muted mb-1">Текст с ошибкой:</p>
        <p className="hebrew-text text-lg font-medium text-foreground" dir="rtl">{content.text}</p>
        {content.hint && <p className="text-label text-lx-muted mt-2 italic">{content.hint}</p>}
      </div>

      <div className="space-y-2">
        <p className="text-small text-lx-muted">Введите исправленный вариант:</p>
        <input aria-label="Исправленный вариант"
          type="text"
          value={value}
          onChange={(e) => { setValue(e.target.value); onAnswer({ correction: e.target.value }) }}
          disabled={disabled || !!showResult}
          dir="rtl"
          className={cn(
            "w-full rounded-card border px-4 py-2.5 transition-[border-color,background-color] duration-240 ease-soft text-base hebrew-text text-right",
            showResult && isCorrect && "border-lx-glow/75 bg-lx-teal/35 text-lx-text",
            showResult && !isCorrect && "border-lx-coral/75 bg-lx-coral/16 text-lx-text",
            !showResult && "border-lx-cream/22 bg-lx-deep/55"
          )}
        />
      </div>

      {showResult && !isCorrect && (
        <div className="text-small text-lx-muted">
          <span className="font-medium">Правильно: </span>
          <span className="hebrew-text" dir="rtl">{correctAnswer.correction}</span>
        </div>
      )}
    </div>
  )
}
