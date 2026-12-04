"use client"

import { useState } from "react"
import type { VerbFormContent, VerbFormAnswer } from "@/types/exercise"
import { sameAnswer } from "@/lib/exercise-check"
import { cn } from "@/lib/utils"

interface Props {
  content: VerbFormContent
  correctAnswer: VerbFormAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  userAnswer?: VerbFormAnswer
  disabled?: boolean
}

export default function VerbForm({ content, correctAnswer, onAnswer, showResult, userAnswer, disabled }: Props) {
  const [value, setValue] = useState(userAnswer?.form ?? "")

  const isCorrect = showResult && (
    sameAnswer(value, correctAnswer.form) ||
    (correctAnswer.alternatives ?? []).some((a) => sameAnswer(value, a))
  )

  return (
    <div className="space-y-4">
      <div className="bg-muted/40 rounded-lg p-4 border border-border">
        <p className="text-sm text-muted-foreground mb-2">{content.instruction}</p>
        <p className="hebrew-text text-2xl font-bold text-primary" dir="rtl">{content.verb}</p>
        {(content.person || content.tense) && (
          <div className="flex gap-3 mt-2 text-xs text-muted-foreground">
            {content.person && <span>Лицо: <strong>{content.person}</strong></span>}
            {content.tense && <span>Время: <strong>{content.tense}</strong></span>}
          </div>
        )}
      </div>

      <input
        type="text"
        value={value}
        onChange={(e) => { setValue(e.target.value); onAnswer({ form: e.target.value }) }}
        disabled={disabled || !!showResult}
        dir="rtl"
        placeholder="הכנס את הצורה..."
        className={cn(
          "w-full px-3 py-2.5 border rounded-lg text-base hebrew-text text-right",
          "focus:outline-none focus:ring-1 focus:ring-ring",
          showResult && isCorrect && "border-green-500 bg-green-50 text-green-800",
          showResult && !isCorrect && "border-red-400 bg-red-50 text-red-800",
          !showResult && "border-input bg-background"
        )}
      />

      {showResult && !isCorrect && (
        <div className="text-sm text-muted-foreground">
          <span className="font-medium">Правильно: </span>
          <span className="hebrew-text font-bold text-base" dir="rtl">{correctAnswer.form}</span>
        </div>
      )}
    </div>
  )
}
