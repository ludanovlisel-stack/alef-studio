"use client"

import { useState } from "react"
import type { SingleChoiceContent, SingleChoiceAnswer } from "@/types/exercise"
import { cn } from "@/lib/utils"
import { CheckCircle2, XCircle } from "lucide-react"
import { nikud } from "@/components/ui/nikud-text"

interface Props {
  content: SingleChoiceContent
  correctAnswer: SingleChoiceAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  userAnswer?: SingleChoiceAnswer
  disabled?: boolean
}

export default function SingleChoice({ content, correctAnswer, onAnswer, showResult, userAnswer, disabled }: Props) {
  const [selected, setSelected] = useState<string | null>(userAnswer?.answer ?? null)

  function pick(opt: string) {
    if (disabled || showResult) return
    setSelected(opt)
    onAnswer({ answer: opt })
  }

  return (
    <div className="space-y-3">
      <p className="font-medium text-foreground leading-relaxed">{nikud(content.question)}</p>
      {content.questionHe && (
        <p className="font-hebrew text-[26px] font-medium leading-relaxed text-foreground" dir="rtl">{nikud(content.questionHe)}</p>
      )}
      <div className="space-y-2 mt-4">
        {content.options.map((opt) => {
          const isSelected = selected === opt
          const isCorrect = correctAnswer.answer === opt
          const isWrong = showResult && isSelected && !isCorrect
          const isCorrectShown = showResult && isCorrect

          return (
            <button
              key={opt}
              type="button"
              onClick={() => pick(opt)}
              disabled={disabled || !!showResult}
              className={cn(
                "w-full text-left px-4 py-3 rounded-lg border text-sm transition-all",
                isCorrectShown && "border-green-500 bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-200",
                isWrong && "border-red-400 bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200",
                isSelected && !showResult && "border-primary bg-primary text-primary-foreground font-semibold shadow-sm",
                !isSelected && !showResult && "border-border hover:border-primary/50 hover:bg-muted/50",
                (disabled || showResult) && "cursor-default"
              )}
            >
              <span className="flex items-center gap-2">
                {isCorrectShown && <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />}
                {isWrong && <XCircle className="w-4 h-4 text-red-500 shrink-0" />}
                {nikud(opt)}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
