"use client"

import { useState } from "react"
import type { FillBlankContent, FillBlankAnswer } from "@/types/exercise"
import { sameAnswer } from "@/lib/exercise-check"
import { cn } from "@/lib/utils"

interface Props {
  content: FillBlankContent
  correctAnswer: FillBlankAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  userAnswer?: FillBlankAnswer
  disabled?: boolean
}

export default function FillBlank({ content, correctAnswer, onAnswer, showResult, userAnswer, disabled }: Props) {
  const parts = content.text.split("___")
  const blankCount = parts.length - 1
  const [values, setValues] = useState<string[]>(userAnswer?.answers ?? Array(blankCount).fill(""))

  function update(idx: number, val: string) {
    if (disabled || showResult) return
    const next = [...values]
    next[idx] = val
    setValues(next)
    onAnswer({ answers: next })
  }

  return (
    <div className="space-y-4">
      {content.textRu && (
        <p className="text-small text-lx-muted italic">{content.textRu}</p>
      )}
      <div className="text-lead leading-loose flex flex-wrap items-center gap-1 font-medium">
        {parts.map((part, i) => (
          <span key={i} className="flex items-center gap-1 flex-wrap">
            {part && <span className="hebrew-text" dir="rtl">{part}</span>}
            {i < blankCount && (
              <input aria-label={`Пропуск ${i + 1}`}
                type="text"
                value={values[i] ?? ""}
                onChange={(e) => update(i, e.target.value)}
                disabled={disabled || !!showResult}
                dir="rtl"
                className={cn(
                  "inline-block w-28 rounded-chip border px-2 py-1 text-center text-base hebrew-text",
                  showResult && sameAnswer(values[i], correctAnswer.answers[i])
                    ? "border-lx-glow/75 bg-lx-teal/35 text-lx-text"
                    : showResult
                    ? "border-lx-coral/75 bg-lx-coral/16 text-lx-text"
                    : "border-lx-sand/40 bg-lx-deep/55"
                )}
              />
            )}
          </span>
        ))}
      </div>
      {showResult && (
        <div className="text-small text-lx-muted mt-2">
          <span className="font-medium">Правильный ответ: </span>
          <span className="hebrew-text" dir="rtl">{correctAnswer.answers.join(", ")}</span>
        </div>
      )}
    </div>
  )
}
