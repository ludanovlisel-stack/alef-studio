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
      <div className="bg-lx-deep/42 rounded-card p-4 border border-lx-cream/14">
        <p className="text-small text-lx-muted mb-2">{content.instruction}</p>
        <p className="hebrew-text text-2xl font-bold text-lx-sand" dir="rtl">{content.verb}</p>
        {(content.person || content.tense) && (
          <div className="flex gap-3 mt-2 text-label text-lx-muted">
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
          "w-full rounded-card border px-4 py-2.5 transition-[border-color,background-color] duration-240 ease-soft text-base hebrew-text text-right",
          showResult && isCorrect && "border-lx-glow/75 bg-lx-teal/35 text-lx-text",
          showResult && !isCorrect && "border-lx-coral/75 bg-lx-coral/16 text-lx-text",
          !showResult && "border-lx-cream/22 bg-lx-deep/55"
        )}
      />

      {showResult && !isCorrect && (
        <div className="text-small text-lx-muted">
          <span className="font-medium">Правильно: </span>
          <span className="hebrew-text font-bold text-base" dir="rtl">{correctAnswer.form}</span>
        </div>
      )}
    </div>
  )
}
