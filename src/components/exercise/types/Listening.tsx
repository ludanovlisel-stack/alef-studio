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
        <div className="bg-lx-deep/42 rounded-card p-4 border border-lx-cream/14 flex items-center gap-3">
          <Volume2 className="w-5 h-5 text-lx-sand shrink-0" />
          <audio controls src={content.audioUrl} className="flex-1 h-8">
            Ваш браузер не поддерживает аудио
          </audio>
        </div>
      ) : (
        <div className="bg-lx-deep/42 rounded-card p-4 border border-lx-cream/14">
          <p className="text-label text-lx-muted mb-2">Текст для прослушивания:</p>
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
                  "ds-press w-full rounded-card border px-4 py-3 text-start text-body",
                  isCorrectShown && "border-lx-glow/75 bg-lx-teal/35 text-lx-text",
                  isWrong && "border-lx-coral/75 bg-lx-coral/16 text-lx-text",
                  isSelected && !showResult && "lx-btn-sand font-semibold",
                  !isSelected && !showResult && "border-lx-cream/18 bg-lx-deep/42 text-lx-text hover:border-lx-cream/42 hover:bg-lx-cream/6",
                  (disabled || showResult) && "cursor-default"
                )}
              >
                <span className="flex items-center gap-2">
                  {isCorrectShown && <CheckCircle2 className="w-4 h-4 text-lx-glow shrink-0" />}
                  {isWrong && <XCircle className="w-4 h-4 text-lx-coral shrink-0" />}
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
            "w-full rounded-card border px-4 py-2.5 transition-[border-color,background-color] duration-240 ease-soft text-small",
            showResult && isCorrectInput && "border-lx-glow/75 bg-lx-teal/35 text-lx-text",
            showResult && !isCorrectInput && "border-lx-coral/75 bg-lx-coral/16 text-lx-text",
            !showResult && "border-lx-cream/22 bg-lx-deep/55"
          )}
        />
      )}

      {showResult && !isCorrectInput && !hasOptions && (
        <div className="text-small text-lx-muted">
          <span className="font-medium">Правильно: </span>{correctAnswer.answer}
        </div>
      )}
    </div>
  )
}
