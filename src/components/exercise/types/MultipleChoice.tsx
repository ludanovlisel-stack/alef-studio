"use client"

import { useState } from "react"
import type { MultipleChoiceContent, MultipleChoiceAnswer } from "@/types/exercise"
import { Check, CheckCircle2, XCircle } from "lucide-react"
import { choiceClass, choiceMarkClass } from "../choice-style"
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
      <p className="text-body font-medium text-lx-text leading-relaxed">{nikud(content.question)}</p>
      {content.questionHe && (
        <p className="hebrew-text text-[26px] text-lx-text" dir="rtl">{nikud(content.questionHe)}</p>
      )}
      <p className="text-label text-lx-muted">Выберите все правильные ответы</p>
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
              aria-pressed={isSelected}
              className={choiceClass({ selected: isSelected, correct: isCorrectShown, missed: isMissed, wrong: isWrong, locked: !!(disabled || showResult) })}
            >
              {(isCorrectShown || isMissed) ? <CheckCircle2 className="w-5 h-5 text-lx-glow shrink-0" />
                : isWrong ? <XCircle className="w-5 h-5 text-lx-coral shrink-0" />
                : <span className={choiceMarkClass(isSelected, true)}>{isSelected && <Check className="h-3 w-3" strokeWidth={3} />}</span>}
              <span dir="auto" className="min-w-0 flex-1">{nikud(opt)}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
