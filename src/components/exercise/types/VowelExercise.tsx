"use client"

import { useState } from "react"
import type { VowelExerciseContent, VowelExerciseAnswer } from "@/types/exercise"
import { sameAnswer } from "@/lib/exercise-check"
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
  const options = content.options?.filter(Boolean) ?? []

  const isCorrect = showResult && sameAnswer(value, correctAnswer.answer, true)

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{content.instruction}</p>

      <div className="bg-muted/40 rounded-lg p-5 text-center border border-border">
        <p className="hebrew-nikud text-5xl font-bold tracking-widest text-foreground" dir="rtl">
          {content.wordWithoutVowels}
        </p>
        <p className="text-xs text-muted-foreground mt-2">Слово без огласовок</p>
      </div>

      {options.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Выберите слово с правильными огласовками:</p>
          <div className="grid grid-cols-2 gap-2">
            {options.map((opt) => {
              const selected = value === opt
              const right = sameAnswer(opt, correctAnswer.answer, true)
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={disabled || !!showResult}
                  onClick={() => { setValue(opt); onAnswer({ answer: opt }) }}
                  dir="rtl"
                  className={cn(
                    "px-3 py-3 border-2 rounded-lg hebrew-nikud text-3xl transition-all",
                    showResult && right && "border-green-500 bg-green-50 text-green-800",
                    showResult && selected && !right && "border-red-400 bg-red-50 text-red-800",
                    !showResult && selected && "border-primary bg-primary/10",
                    !showResult && !selected && "border-border hover:border-primary/50",
                    showResult && !selected && !right && "border-border opacity-60"
                  )}
                >
                  {opt}
                </button>
              )
            })}
          </div>
        </div>
      ) : (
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
      )}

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
