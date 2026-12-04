"use client"

import { useState } from "react"
import type { ListeningContent, ListeningAnswer } from "@/types/exercise"
import { sameAnswer } from "@/lib/exercise-check"
import { cn } from "@/lib/utils"
import { Volume2, CheckCircle2, XCircle } from "lucide-react"
import { nikud } from "@/components/ui/nikud-text"

interface Props {
  content: ListeningContent
  correctAnswer: ListeningAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  userAnswer?: ListeningAnswer
  disabled?: boolean
}

export default function Listening({ content, correctAnswer, onAnswer, showResult, userAnswer, disabled }: Props) {
  const [value, setValue] = useState(userAnswer?.answer ?? "")
  const [selected, setSelected] = useState<string | null>(userAnswer?.answer ?? null)

  const isCorrectInput = showResult && sameAnswer(value, correctAnswer.answer)
  const hasOptions = content.options && content.options.length > 0

  return (
    <div className="space-y-4">
      {/* Audio player (if URL provided) */}
      {content.audioUrl ? (
        <div className="bg-muted/40 rounded-lg p-4 border border-border flex items-center gap-3">
          <Volume2 className="w-5 h-5 text-primary shrink-0" />
          <audio controls src={content.audioUrl} className="flex-1 h-8">
            Ваш браузер не поддерживает аудио
          </audio>
        </div>
      ) : (
        <div className="bg-muted/40 rounded-lg p-4 border border-border">
          <p className="text-xs text-muted-foreground mb-2">Текст для прослушивания:</p>
          <p className="hebrew-text text-lg font-medium text-foreground" dir="rtl">
            {content.transcript ?? "— аудио файл не прикреплён —"}
          </p>
        </div>
      )}

      <p className="font-medium text-foreground">{nikud(content.question)}</p>

      {hasOptions ? (
        <div className="space-y-2">
          {content.options!.map((opt) => {
            const isSelected = selected === opt
            const isCorrectOpt = correctAnswer.answer === opt
            const isWrong = showResult && isSelected && !isCorrectOpt
            const isCorrectShown = showResult && isCorrectOpt

            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  if (disabled || showResult) return
                  setSelected(opt)
                  setValue(opt)
                  onAnswer({ answer: opt })
                }}
                disabled={disabled || !!showResult}
                className={cn(
                  "w-full text-left px-4 py-3 rounded-lg border text-sm transition-all",
                  isCorrectShown && "border-green-500 bg-green-50 text-green-800",
                  isWrong && "border-red-400 bg-red-50 text-red-800",
                  isSelected && !showResult && "border-primary bg-primary text-primary-foreground font-semibold shadow-sm",
                  !isSelected && !showResult && "border-border hover:border-primary/50 hover:bg-muted/50",
                  (disabled || showResult) && "cursor-default"
                )}
              >
                <span className="flex items-center gap-2">
                  {isCorrectShown && <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />}
                  {isWrong && <XCircle className="w-4 h-4 text-red-500 shrink-0" />}
                  {nikud(opt)}
                </span>
              </button>
            )
          })}
        </div>
      ) : (
        <input
          type="text"
          value={value}
          onChange={(e) => { setValue(e.target.value); onAnswer({ answer: e.target.value }) }}
          disabled={disabled || !!showResult}
          placeholder="Введите ответ..."
          className={cn(
            "w-full px-3 py-2.5 border rounded-lg text-sm",
            "focus:outline-none focus:ring-1 focus:ring-ring",
            showResult && isCorrectInput && "border-green-500 bg-green-50 text-green-800",
            showResult && !isCorrectInput && "border-red-400 bg-red-50 text-red-800",
            !showResult && "border-input bg-background"
          )}
        />
      )}

      {showResult && !isCorrectInput && !hasOptions && (
        <div className="text-sm text-muted-foreground">
          <span className="font-medium">Правильно: </span>{correctAnswer.answer}
        </div>
      )}
    </div>
  )
}
