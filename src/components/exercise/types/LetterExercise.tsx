"use client"

import { useState } from "react"
import type { LetterExerciseContent, LetterExerciseAnswer } from "@/types/exercise"
import { sameAnswer } from "@/lib/exercise-check"
import { cn } from "@/lib/utils"

interface Props {
  content: LetterExerciseContent
  correctAnswer: LetterExerciseAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  userAnswer?: LetterExerciseAnswer
  disabled?: boolean
}

export default function LetterExercise({ content, correctAnswer, onAnswer, showResult, userAnswer, disabled }: Props) {
  const [value, setValue] = useState(userAnswer?.answer ?? "")
  const [selected, setSelected] = useState<string | null>(null)

  const isCorrect = showResult && sameAnswer(value, correctAnswer.answer)

  if (content.mode === "identify") {
    return (
      <div className="space-y-4">
        <p className="text-small text-lx-muted">{content.instruction}</p>
        <div className="flex flex-wrap gap-3 justify-center">
          {content.letters.map((letter, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                if (disabled || showResult) return
                setSelected(letter)
                setValue(letter)
                onAnswer({ answer: letter })
              }}
              disabled={disabled || !!showResult}
              className={cn(
                "w-14 h-14 rounded-xl border-2 text-2xl font-bold hebrew-text transition-all",
                showResult && letter === correctAnswer.answer && "border-lx-glow/75 bg-lx-teal/35 text-lx-text",
                showResult && letter !== correctAnswer.answer && selected === letter && "border-lx-coral/75 bg-lx-coral/16",
                !showResult && selected === letter && "border-lx-sand bg-lx-sand/14",
                !showResult && selected !== letter && "border-lx-cream/18 hover:border-lx-cream/42"
              )}
            >
              {letter}
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <p className="text-small text-lx-muted">{content.instruction}</p>
      <div className="flex flex-wrap gap-2 justify-center mb-2">
        {content.letters.map((letter, idx) => (
          <span key={idx} className="text-3xl font-bold hebrew-text px-2">{letter}</span>
        ))}
      </div>
      <input aria-label="Ваш ответ"
        type="text"
        value={value}
        onChange={(e) => { setValue(e.target.value); onAnswer({ answer: e.target.value }) }}
        disabled={disabled || !!showResult}
        dir="rtl"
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
          <span className="hebrew-text" dir="rtl">{correctAnswer.answer}</span>
        </div>
      )}
    </div>
  )
}
