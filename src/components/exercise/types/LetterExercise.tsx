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
        <p className="text-sm text-muted-foreground">{content.instruction}</p>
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
                showResult && letter === correctAnswer.answer && "border-green-500 bg-green-50 text-green-800",
                showResult && letter !== correctAnswer.answer && selected === letter && "border-red-400 bg-red-50",
                !showResult && selected === letter && "border-primary bg-primary/10",
                !showResult && selected !== letter && "border-border hover:border-primary/50"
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
      <p className="text-sm text-muted-foreground">{content.instruction}</p>
      <div className="flex flex-wrap gap-2 justify-center mb-2">
        {content.letters.map((letter, idx) => (
          <span key={idx} className="text-3xl font-bold hebrew-text px-2">{letter}</span>
        ))}
      </div>
      <input
        type="text"
        value={value}
        onChange={(e) => { setValue(e.target.value); onAnswer({ answer: e.target.value }) }}
        disabled={disabled || !!showResult}
        dir="rtl"
        className={cn(
          "w-full px-3 py-2.5 border rounded-lg text-base hebrew-text text-right",
          "focus:outline-none focus:ring-1 focus:ring-ring",
          showResult && isCorrect && "border-green-500 bg-green-50 text-green-800",
          showResult && !isCorrect && "border-red-400 bg-red-50 text-red-800",
          !showResult && "border-input bg-background"
        )}
      />
      {showResult && !isCorrect && (
        <div className="text-sm text-muted-foreground">
          <span className="font-medium">Правильно: </span>
          <span className="hebrew-text" dir="rtl">{correctAnswer.answer}</span>
        </div>
      )}
    </div>
  )
}
