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
      <div className="bg-muted/40 rounded-lg p-4 border border-border">
        <p className="text-xs text-muted-foreground mb-1">
          {content.sourceLang === "he" ? "Иврит" : "Русский"} → {content.targetLang === "he" ? "Иврит" : "Русский"}
        </p>
        <p
          className={cn("text-lg font-medium", isHe && "hebrew-text")}
          dir={isHe ? "rtl" : undefined}
        >
          {content.source}
        </p>
        {content.hint && <p className="text-xs text-muted-foreground mt-2 italic">{content.hint}</p>}
      </div>

      <div className="flex items-center gap-2">
        <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0 rtl:-scale-x-100" />
        <input
          type="text"
          value={value}
          onChange={(e) => { setValue(e.target.value); onAnswer({ answer: e.target.value }) }}
          disabled={disabled || !!showResult}
          dir={content.targetLang === "he" ? "rtl" : undefined}
          placeholder={content.targetLang === "he" ? "כתוב בעברית..." : "Введите перевод..."}
          className={cn(
            "flex-1 px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-ring",
            content.targetLang === "he" && "hebrew-text text-right",
            showResult && isCorrect && "border-green-500 bg-green-50 text-green-800",
            showResult && !isCorrect && "border-red-400 bg-red-50 text-red-800",
            !showResult && "border-input bg-background"
          )}
        />
      </div>

      {showResult && !isCorrect && (
        <div className="text-sm text-muted-foreground">
          <span className="font-medium">Правильно: </span>
          <span className={cn(content.targetLang === "he" && "hebrew-text")} dir={content.targetLang === "he" ? "rtl" : undefined}>
            {correctAnswer.answer}
          </span>
        </div>
      )}
    </div>
  )
}
