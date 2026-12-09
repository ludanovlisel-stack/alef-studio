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
      <div className="bg-lx-deep/42 rounded-card p-4 border border-lx-cream/14">
        <p className="font-medium text-foreground">{content.prompt}</p>
        {content.promptHe && (
          <p className="text-lx-muted hebrew-text mt-2" dir="rtl">{content.promptHe}</p>
        )}
        {content.hints && content.hints.length > 0 && (
          <div className="mt-3 space-y-1">
            <p className="text-label font-medium text-lx-muted">Подсказки:</p>
            {content.hints.map((hint, i) => (
              <p key={i} className="text-label text-lx-muted">· {hint}</p>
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
            "w-full rounded-card border px-4 py-2.5 transition-[border-color,background-color] duration-240 ease-soft text-base hebrew-text text-right resize-none",
            !showResult && "border-lx-cream/22 bg-lx-deep/55"
          )}
        />
        <div className="flex justify-between text-label text-lx-muted">
          <span>{wordCount} слов{minWords > 0 ? ` (минимум ${minWords})` : ""}</span>
          {minWords > 0 && wordCount >= minWords && (
            <span className="text-lx-glow">✓ Достаточно слов</span>
          )}
        </div>
      </div>

      {showResult && (
        <div className="bg-blue-50 border border-blue-200 rounded-card p-4 text-small">
          <p className="font-medium text-blue-800 mb-1">Пример правильного ответа:</p>
          <p className="text-blue-700 hebrew-text" dir="rtl">{correctAnswer.sampleAnswer}</p>
          <p className="text-label text-blue-600 mt-2">Преподаватель проверит ваш ответ вручную</p>
        </div>
      )}
    </div>
  )
}
