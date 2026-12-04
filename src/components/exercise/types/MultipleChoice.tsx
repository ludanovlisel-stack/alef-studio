"use client"

import { useState } from "react"
import type { MultipleChoiceContent, MultipleChoiceAnswer } from "@/types/exercise"
import { cn } from "@/lib/utils"
import { CheckCircle2, XCircle } from "lucide-react"
import { nikud } from "@/components/ui/nikud-text"

interface Props {
  content: MultipleChoiceContent
  correctAnswer: MultipleChoiceAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  userAnswer?: MultipleChoiceAnswer
  disabled?: boolean
}

export default function MultipleChoice({ content, correctAnswer, onAnswer, showResult, userAnswer, disabled }: Props) {
  const [selected, setSelected] = useState<Set<string>>(new Set(userAnswer?.answers ?? []))

  function toggle(opt: string) {
    if (disabled || showResult) return
    const next = new Set(selected)
    next.has(opt) ? next.delete(opt) : next.add(opt)
    setSelected(next)
    onAnswer({ answers: [...next] })
  }

  const correctSet = new Set(correctAnswer.answers)

  return (
    <div className="space-y-3">
      <p className="font-medium text-foreground leading-relaxed">{nikud(content.question)}</p>
      {content.questionHe && (
        <p className="text-muted-foreground hebrew-text text-lg" dir="rtl">{nikud(content.questionHe)}</p>
      )}
      <p className="text-xs text-muted-foreground">Выберите все правильные ответы</p>
      <div className="space-y-2 mt-2">
        {content.options.map((opt) => {
          const isSelected = selected.has(opt)
          const isCorrect = correctSet.has(opt)
          const isWrong = showResult && isSelected && !isCorrect
          const isMissed = showResult && !isSelected && isCorrect
          const isCorrectShown = showResult && isSelected && isCorrect

          return (
            <button
              key={opt}
              type="button"
              onClick={() => toggle(opt)}
              disabled={disabled || !!showResult}
              className={cn(
                "w-full text-left px-4 py-3 rounded-lg border text-sm transition-all",
                isCorrectShown && "border-green-500 bg-green-50 text-green-800",
                isMissed && "border-green-400 bg-green-50/50 text-green-700",
                isWrong && "border-red-400 bg-red-50 text-red-800",
                isSelected && !showResult && "border-primary bg-primary text-primary-foreground font-semibold shadow-sm",
                !isSelected && !showResult && "border-border hover:border-primary/50 hover:bg-muted/50",
                (disabled || showResult) && "cursor-default"
              )}
            >
              <span className="flex items-center gap-2">
                {(isCorrectShown || isMissed) && <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />}
                {isWrong && <XCircle className="w-4 h-4 text-red-500 shrink-0" />}
                <span className={cn("mr-auto", isSelected && !showResult && "font-medium")}>{nikud(opt)}</span>
                {isSelected && !showResult && (
                  <span className="w-4 h-4 rounded border-2 border-white bg-white/20 flex items-center justify-center shrink-0">
                    <svg className="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 12 12">
                      <path d="M10 3L5 8.5 2 5.5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
