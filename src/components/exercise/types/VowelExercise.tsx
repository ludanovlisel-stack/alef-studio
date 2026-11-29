"use client"

import { useState } from "react"
import type { VowelExerciseContent, VowelExerciseAnswer } from "@/types/exercise"
import { cn } from "@/lib/utils"

interface Props {
  content: VowelExerciseContent
  correctAnswer: VowelExerciseAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  userAnswer?: VowelExerciseAnswer
  disabled?: boolean
}

export default function VowelExercise({ content, correctAnswer, onAnswer, showResult, userAnswer, disabled }: Props) {
  const [value, setValue] = useState(userAnswer?.answer ?? "")

  const isCorrect = showResult && value.trim() === correctAnswer.answer.trim()

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{content.instruction}</p>

      <div className="bg-muted/40 rounded-lg p-5 text-center border border-border">
        <p className="hebrew-nikud text-5xl font-bold tracking-widest text-foreground" dir="rtl">
          {content.wordWithoutVowels}
        </p>
        <p className="text-xs text-muted-foreground mt-2">Слово без огласовок</p>
      </div>

      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Введите слово с огласовками (никуд):</p>
        <input
          type="text"
          value={value}
          onChange={(e) => { setValue(e.target.value); onAnswer({ answer: e.target.value }) }}
          disabled={disabled || !!showResult}
          dir="rtl"
          className={cn(
            "w-full px-3 py-2.5 border rounded-lg hebrew-nikud text-2xl text-right text-center",
            "focus:outline-none focus:ring-1 focus:ring-ring",
            showResult && isCorrect && "border-green-500 bg-green-50 text-green-800",
            showResult && !isCorrect && "border-red-400 bg-red-50 text-red-800",
            !showResult && "border-input bg-background"
          )}
        />
      </div>

      {showResult && (
        <div className="text-center">
          <p className="text-xs text-muted-foreground mb-1">Правильно:</p>
          <p className="hebrew-nikud text-3xl font-bold text-green-700" dir="rtl">
            {correctAnswer.answer}
          </p>
        </div>
      )}
    </div>
  )
}
