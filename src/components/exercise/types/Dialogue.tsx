"use client"

import { useState } from "react"
import type { DialogueContent, DialogueAnswer } from "@/types/exercise"
import { sameAnswer } from "@/lib/exercise-check"
import { cn } from "@/lib/utils"
import SpokenDialogue from "./SpokenDialogue"

interface Props {
  /** For the voiced lines of a spoken dialogue */
  exerciseId?: string
  content: DialogueContent
  correctAnswer: DialogueAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  userAnswer?: DialogueAnswer
  disabled?: boolean
}

export default function Dialogue(props: Props) {
  if (props.content.spoken && props.exerciseId) return <SpokenDialogue {...props} exerciseId={props.exerciseId} />
  return <TypedDialogue {...props} />
}

function TypedDialogue({ content, correctAnswer, onAnswer, showResult, userAnswer, disabled }: Props) {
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
        <p className="border-s-2 border-[rgba(223,189,145,0.6)] ps-3 text-sm italic text-lx-cream/85">{content.context}</p>
      )}
      <div className="space-y-2.5">
        {content.lines.map((line, lineIdx) => {
          const currentBlankIdx = line.isBlank ? blankIdx++ : -1
          const isCorrect = showResult && line.isBlank &&
            sameAnswer(answers[currentBlankIdx], correctAnswer.answers[currentBlankIdx])
          const isWrong = showResult && line.isBlank && !isCorrect

          return (
            <div key={lineIdx} className="flex items-start gap-3">
              <span className="flex w-20 shrink-0 items-center justify-end gap-2 pt-2 text-xs font-semibold text-lx-sand">
                <span className="truncate">{line.speaker}</span>
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[rgba(246,230,204,0.45)] bg-[radial-gradient(circle_at_35%_30%,rgba(249,220,174,0.45),rgba(16,73,75,0.7))] text-[11px] text-lx-text">
                  {line.speaker?.trim().charAt(0)}
                </span>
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
                    "flex-1 rounded-[16px] border px-4 py-2.5 text-[19px] hebrew-text text-right text-lx-text",
                    "focus:outline-none focus:ring-2 focus:ring-[rgba(223,189,145,0.3)]",
                    isCorrect && "border-[rgba(131,198,190,0.75)] bg-[rgba(40,124,121,0.35)]",
                    isWrong && "border-[rgba(216,148,137,0.75)] bg-[rgba(216,148,137,0.16)]",
                    !showResult && "border-dashed border-[rgba(223,189,145,0.55)] bg-[rgba(4,31,36,0.55)]",
                    "w-full"
                  )}
                />
                {line.hint && <p className="text-xs italic text-lx-muted">{line.hint}</p>}
                </div>
              ) : (
                <p className="flex-1 rounded-[16px] border border-[rgba(131,198,190,0.28)] bg-[linear-gradient(135deg,rgba(131,198,190,0.16),rgba(8,52,55,0.55))] px-4 py-2.5 text-[19px] hebrew-text text-lx-text" dir="rtl">{line.text}</p>
              )}
            </div>
          )
        })}
      </div>
      {showResult && (
        <div className="text-sm text-lx-muted">
          <span className="font-medium text-lx-cream">Правильные ответы: </span>
          <span className="hebrew-text" dir="rtl">{correctAnswer.answers.join(" · ")}</span>
        </div>
      )}
    </div>
  )
}
