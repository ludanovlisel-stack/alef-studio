"use client"

import { useState } from "react"
import type { TranslateContent, TranslateAnswer } from "@/types/exercise"
import { sameAnswer } from "@/lib/exercise-check"
import { cn } from "@/lib/utils"
import { ArrowRight } from "lucide-react"

interface Props {
  content: TranslateContent
  correctAnswer: TranslateAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  userAnswer?: TranslateAnswer
  disabled?: boolean
}

export default function Translate({ content, correctAnswer, onAnswer, showResult, userAnswer, disabled }: Props) {
  const [value, setValue] = useState(userAnswer?.answer ?? "")

  const isHe = content.sourceLang === "he"
  const isCorrect = showResult && (
    sameAnswer(value, correctAnswer.answer) ||
    (correctAnswer.alternatives ?? []).some(
      (a) => sameAnswer(value, a)
    )
  )

  return (
    <div className="space-y-4">
      <div className="bg-lx-deep/42 rounded-card p-4 border border-lx-cream/14">
        <p className="text-label text-lx-muted mb-1">
          {content.sourceLang === "he" ? "Иврит" : "Русский"} → {content.targetLang === "he" ? "Иврит" : "Русский"}
        </p>
        <p
          className={cn("text-lg font-medium", isHe && "hebrew-text")}
          dir={isHe ? "rtl" : undefined}
        >
          {content.source}
        </p>
        {content.hint && <p className="text-label text-lx-muted mt-2 italic">{content.hint}</p>}
      </div>

      <div className="flex items-center gap-2">
        <ArrowRight className="w-4 h-4 text-lx-muted shrink-0 rtl:-scale-x-100" />
        <input
          type="text"
          value={value}
          onChange={(e) => { setValue(e.target.value); onAnswer({ answer: e.target.value }) }}
          disabled={disabled || !!showResult}
          dir={content.targetLang === "he" ? "rtl" : undefined}
          placeholder={content.targetLang === "he" ? "כתוב בעברית..." : "Введите перевод..."}
          className={cn(
            "flex-1 rounded-card border px-4 py-2.5 text-body transition-[border-color,background-color] duration-240 ease-soft",
            content.targetLang === "he" && "hebrew-text text-right",
            showResult && isCorrect && "border-lx-glow/75 bg-lx-teal/35 text-lx-text",
            showResult && !isCorrect && "border-lx-coral/75 bg-lx-coral/16 text-lx-text",
            !showResult && "border-lx-cream/22 bg-lx-deep/55"
          )}
        />
      </div>

      {showResult && !isCorrect && (
        <div className="text-small text-lx-muted">
          <span className="font-medium">Правильно: </span>
          <span className={cn(content.targetLang === "he" && "hebrew-text")} dir={content.targetLang === "he" ? "rtl" : undefined}>
            {correctAnswer.answer}
          </span>
        </div>
      )}
    </div>
  )
}
