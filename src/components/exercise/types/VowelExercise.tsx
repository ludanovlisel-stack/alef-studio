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
      <p className="text-small text-lx-muted">{content.instruction}</p>

      <div className="bg-lx-deep/42 rounded-card p-5 text-center border border-lx-cream/14">
        <p className="hebrew-nikud text-5xl font-bold tracking-widest text-foreground" dir="rtl">
          {content.wordWithoutVowels}
        </p>
        <p className="text-label text-lx-muted mt-2">Слово без огласовок</p>
      </div>

      {options.length > 0 ? (
        <div className="space-y-2">
          <p className="text-small text-lx-muted">Выберите слово с правильными огласовками:</p>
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
                    showResult && right && "border-lx-glow/75 bg-lx-teal/35 text-lx-text",
                    showResult && selected && !right && "border-lx-coral/75 bg-lx-coral/16 text-lx-text",
                    !showResult && selected && "border-lx-sand bg-lx-sand/14",
                    !showResult && !selected && "border-lx-cream/18 hover:border-lx-cream/42",
                    showResult && !selected && !right && "border-lx-cream/18 opacity-60"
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
          <p className="text-small text-lx-muted">Введите слово с огласовками (никуд):</p>
          <input aria-label="Слово с огласовками"
            type="text"
            value={value}
            onChange={(e) => { setValue(e.target.value); onAnswer({ answer: e.target.value }) }}
            disabled={disabled || !!showResult}
            dir="rtl"
            className={cn(
              "w-full rounded-card border px-4 py-2.5 transition-[border-color,background-color] duration-240 ease-soft hebrew-nikud text-2xl text-right text-center",
              showResult && isCorrect && "border-lx-glow/75 bg-lx-teal/35 text-lx-text",
              showResult && !isCorrect && "border-lx-coral/75 bg-lx-coral/16 text-lx-text",
              !showResult && "border-lx-cream/22 bg-lx-deep/55"
            )}
          />
        </div>
      )}

      {showResult && (
        <div className="text-center">
          <p className="text-label text-lx-muted mb-1">Правильно:</p>
          <p className="hebrew-nikud text-3xl font-bold text-lx-glow" dir="rtl">
            {correctAnswer.answer}
          </p>
        </div>
      )}
    </div>
  )
}
