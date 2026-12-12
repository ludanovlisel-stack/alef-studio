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
        <p className="border-s-2 border-lx-sand/60 ps-3 text-small italic text-lx-cream/85">{content.context}</p>
      )}
      <div className="space-y-2.5">
        {content.lines.map((line, lineIdx) => {
          const currentBlankIdx = line.isBlank ? blankIdx++ : -1
          const isCorrect = showResult && line.isBlank &&
            sameAnswer(answers[currentBlankIdx], correctAnswer.answers[currentBlankIdx])
          const isWrong = showResult && line.isBlank && !isCorrect

          return (
            <div key={lineIdx} className="flex items-start gap-3">
              <span className="flex w-20 shrink-0 items-center justify-end gap-2 pt-2 text-label font-semibold text-lx-sand">
                <span className="truncate">{line.speaker}</span>
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-lx-cream/45 bg-[radial-gradient(circle_at_35%_30%,rgba(249,220,174,0.45),rgb(var(--lx-tint-mid,16_73_75)/0.7))] text-label text-lx-text">
                  {line.speaker?.trim().charAt(0)}
                </span>
              </span>
              {line.isBlank ? (
                <div className="flex-1 space-y-1">
                <input aria-label="Ваш ответ"
                  type="text"
                  value={answers[currentBlankIdx] ?? ""}
                  onChange={(e) => update(currentBlankIdx, e.target.value)}
                  disabled={disabled || !!showResult}
                  dir="rtl"
                  className={cn(
                    "flex-1 rounded-card border px-4 py-2.5 text-[19px] hebrew-text text-right text-lx-text",
                    "focus:outline-none focus:ring-2 focus:ring-lx-sand/30",
                    isCorrect && "border-lx-glow/75 bg-lx-teal/35",
                    isWrong && "border-lx-coral/75 bg-lx-coral/16",
                    !showResult && "border-dashed border-lx-sand/55 bg-lx-deep/55",
                    "w-full"
                  )}
                />
                {line.hint && <p className="text-label italic text-lx-muted">{line.hint}</p>}
                </div>
              ) : (
                <p className="flex-1 rounded-card border border-lx-glow/28 bg-[linear-gradient(135deg,rgba(131,198,190,0.16),rgb(var(--lx-tint,8_52_55)/0.55))] px-4 py-2.5 text-[19px] hebrew-text text-lx-text" dir="rtl">{line.text}</p>
              )}
            </div>
          )
        })}
      </div>
      {showResult && (
        <div className="text-small text-lx-muted">
          <span className="font-medium text-lx-cream">Правильные ответы: </span>
          <span className="hebrew-text" dir="rtl">{correctAnswer.answers.join(" · ")}</span>
        </div>
      )}
    </div>
  )
}
