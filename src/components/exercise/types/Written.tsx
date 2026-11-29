"use client"

import { useState } from "react"
import type { WrittenContent, WrittenAnswer } from "@/types/exercise"
import { cn } from "@/lib/utils"

interface Props {
  content: WrittenContent
  correctAnswer: WrittenAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  userAnswer?: { text: string }
  disabled?: boolean
}

export default function Written({ content, correctAnswer, onAnswer, showResult, userAnswer, disabled }: Props) {
  const [value, setValue] = useState(userAnswer?.text ?? "")
  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0
  const minWords = content.minWords ?? 0

  return (
    <div className="space-y-4">
      <div className="bg-muted/40 rounded-lg p-4 border border-border">
        <p className="font-medium text-foreground">{content.prompt}</p>
        {content.promptHe && (
          <p className="text-muted-foreground hebrew-text mt-2" dir="rtl">{content.promptHe}</p>
        )}
        {content.hints && content.hints.length > 0 && (
          <div className="mt-3 space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Подсказки:</p>
            {content.hints.map((hint, i) => (
              <p key={i} className="text-xs text-muted-foreground">· {hint}</p>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-1">
        <textarea
          value={value}
          onChange={(e) => { setValue(e.target.value); onAnswer({ text: e.target.value }) }}
          disabled={disabled || !!showResult}
          dir="rtl"
          rows={5}
          placeholder="כתוב כאן..."
          className={cn(
            "w-full px-3 py-2.5 border rounded-lg text-base hebrew-text text-right resize-none",
            "focus:outline-none focus:ring-1 focus:ring-ring",
            !showResult && "border-input bg-background"
          )}
        />
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{wordCount} слов{minWords > 0 ? ` (минимум ${minWords})` : ""}</span>
          {minWords > 0 && wordCount >= minWords && (
            <span className="text-green-600">✓ Достаточно слов</span>
          )}
        </div>
      </div>

      {showResult && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm">
          <p className="font-medium text-blue-800 mb-1">Пример правильного ответа:</p>
          <p className="text-blue-700 hebrew-text" dir="rtl">{correctAnswer.sampleAnswer}</p>
          <p className="text-xs text-blue-600 mt-2">Преподаватель проверит ваш ответ вручную</p>
        </div>
      )}
    </div>
  )
}
