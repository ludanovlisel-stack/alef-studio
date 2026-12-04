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
        <p className="text-sm text-muted-foreground italic">{content.textRu}</p>
      )}
      <div className="text-lg leading-loose flex flex-wrap items-center gap-1 font-medium">
        {parts.map((part, i) => (
          <span key={i} className="flex items-center gap-1 flex-wrap">
            {part && <span className="hebrew-text" dir="rtl">{part}</span>}
            {i < blankCount && (
              <input
                type="text"
                value={values[i] ?? ""}
                onChange={(e) => update(i, e.target.value)}
                disabled={disabled || !!showResult}
                dir="rtl"
                className={cn(
                  "inline-block w-28 px-2 py-1 border rounded text-center text-base hebrew-text",
                  "focus:outline-none focus:ring-1 focus:ring-ring",
                  showResult && sameAnswer(values[i], correctAnswer.answers[i])
                    ? "border-green-500 bg-green-50 text-green-800"
                    : showResult
                    ? "border-red-400 bg-red-50 text-red-800"
                    : "border-primary/40 bg-background"
                )}
              />
            )}
          </span>
        ))}
      </div>
      {showResult && (
        <div className="text-sm text-muted-foreground mt-2">
          <span className="font-medium">Правильный ответ: </span>
          <span className="hebrew-text" dir="rtl">{correctAnswer.answers.join(", ")}</span>
        </div>
      )}
    </div>
  )
}
