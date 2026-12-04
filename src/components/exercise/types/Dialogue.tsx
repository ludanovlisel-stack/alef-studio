"use client"

import { useState } from "react"
import type { DialogueContent, DialogueAnswer } from "@/types/exercise"
import { sameAnswer } from "@/lib/exercise-check"
import { cn } from "@/lib/utils"

interface Props {
  content: DialogueContent
  correctAnswer: DialogueAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  userAnswer?: DialogueAnswer
  disabled?: boolean
}

export default function Dialogue({ content, correctAnswer, onAnswer, showResult, userAnswer, disabled }: Props) {
  const blanks = content.lines.filter((l) => l.isBlank)
  const [answers, setAnswers] = useState<string[]>(userAnswer?.answers ?? Array(blanks.length).fill(""))

  let blankIdx = 0

  function update(idx: number, val: string) {
    if (disabled || showResult) return
    const next = [...answers]
    next[idx] = val
    setAnswers(next)
    onAnswer({ answers: next })
  }

  return (
    <div className="space-y-4">
      {content.context && (
        <p className="text-sm text-muted-foreground italic border-l-2 border-primary/30 pl-3">{content.context}</p>
      )}
      <div className="space-y-3">
        {content.lines.map((line, lineIdx) => {
          const currentBlankIdx = line.isBlank ? blankIdx++ : -1
          const isCorrect = showResult && line.isBlank &&
            sameAnswer(answers[currentBlankIdx], correctAnswer.answers[currentBlankIdx])
          const isWrong = showResult && line.isBlank && !isCorrect

          return (
            <div key={lineIdx} className="flex items-start gap-3">
              <span className="text-xs font-medium text-muted-foreground shrink-0 mt-1 w-16 text-right">
                {line.speaker}:
              </span>
              {line.isBlank ? (
                <div className="flex-1 space-y-1">
                <input
                  type="text"
                  value={answers[currentBlankIdx] ?? ""}
                  onChange={(e) => update(currentBlankIdx, e.target.value)}
                  disabled={disabled || !!showResult}
                  dir="rtl"
                  className={cn(
                    "flex-1 px-3 py-1.5 border rounded text-sm hebrew-text text-right",
                    "focus:outline-none focus:ring-1 focus:ring-ring",
                    isCorrect && "border-green-500 bg-green-50 text-green-800",
                    isWrong && "border-red-400 bg-red-50 text-red-800",
                    !showResult && "border-input bg-background",
                    "w-full"
                  )}
                />
                {line.hint && <p className="text-xs text-muted-foreground italic">{line.hint}</p>}
                </div>
              ) : (
                <p className="flex-1 text-sm hebrew-text pt-1" dir="rtl">{line.text}</p>
              )}
            </div>
          )
        })}
      </div>
      {showResult && (
        <div className="text-sm text-muted-foreground">
          <span className="font-medium">Правильные ответы: </span>
          <span className="hebrew-text" dir="rtl">{correctAnswer.answers.join(" · ")}</span>
        </div>
      )}
    </div>
  )
}
