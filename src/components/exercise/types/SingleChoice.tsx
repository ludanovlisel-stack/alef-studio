"use client"

import { useState } from "react"
import type { SingleChoiceContent, SingleChoiceAnswer } from "@/types/exercise"
import { Check, CheckCircle2, XCircle } from "lucide-react"
import { choiceClass, choiceMarkClass } from "../choice-style"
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
      <p className="text-[16px] font-medium text-lx-text leading-relaxed">{nikud(content.question)}</p>
      {content.questionHe && (
        <p className="font-hebrew text-[30px] font-medium leading-relaxed text-lx-text drop-shadow-[0_0_14px_rgba(246,220,170,0.25)]" dir="rtl">{nikud(content.questionHe)}</p>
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
              aria-pressed={isSelected}
              className={choiceClass({ selected: isSelected, correct: isCorrectShown, wrong: isWrong, locked: !!(disabled || showResult) })}
            >
              {isCorrectShown ? <CheckCircle2 className="w-5 h-5 text-lx-glow shrink-0" />
                : isWrong ? <XCircle className="w-5 h-5 text-lx-coral shrink-0" />
                : <span className={choiceMarkClass(isSelected)}>{isSelected && <Check className="h-3 w-3" strokeWidth={3} />}</span>}
              <span dir="auto" className="min-w-0 flex-1">{nikud(opt)}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
