"use client"

import { useState } from "react"
import type { DragOrderContent, DragOrderAnswer } from "@/types/exercise"
import { shuffle, stableShuffle } from "@/lib/shuffle"
import { cn } from "@/lib/utils"
import { GripVertical, RotateCcw } from "lucide-react"

interface Props {
  content: DragOrderContent
  correctAnswer: DragOrderAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  userAnswer?: DragOrderAnswer
  disabled?: boolean
}

export default function DragOrder({ content, correctAnswer, onAnswer, showResult, userAnswer, disabled }: Props) {
  const [order, setOrder] = useState<string[]>(
    userAnswer?.order ?? stableShuffle(content.words, true)
  )
  const [dragging, setDragging] = useState<number | null>(null)

  function onDragStart(idx: number) {
    if (disabled || showResult) return
    setDragging(idx)
  }

  function onDragOver(e: React.DragEvent, idx: number) {
    e.preventDefault()
    if (dragging === null || dragging === idx) return
    const next = [...order]
    const [item] = next.splice(dragging, 1)
    next.splice(idx, 0, item)
    setOrder(next)
    setDragging(idx)
    onAnswer({ order: next })
  }

  function onDragEnd() {
    setDragging(null)
  }

  function reset() {
    const shuffled = shuffle(content.words)
    setOrder(shuffled)
    onAnswer({ order: shuffled })
  }

  return (
    <div className="space-y-4">
      {content.instruction && (
        <p className="text-sm text-muted-foreground">{content.instruction}</p>
      )}
      {content.instructionHe && (
        <p className="text-sm text-muted-foreground hebrew-text" dir="rtl">{content.instructionHe}</p>
      )}
      <div className="space-y-2">
        {order.map((word, idx) => {
          const isCorrect = showResult && correctAnswer.order[idx] === word
          const isWrong = showResult && !isCorrect

          return (
            <div
              key={`${word}-${idx}`}
              draggable={!disabled && !showResult}
              onDragStart={() => onDragStart(idx)}
              onDragOver={(e) => onDragOver(e, idx)}
              onDragEnd={onDragEnd}
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-lg border text-sm",
                isCorrect && "border-green-500 bg-green-50 text-green-800",
                isWrong && "border-red-400 bg-red-50 text-red-800",
                !showResult && dragging === idx && "opacity-50 border-primary",
                !showResult && dragging !== idx && "border-border bg-card hover:border-primary/40",
                !disabled && !showResult && "cursor-grab active:cursor-grabbing"
              )}
            >
              {!showResult && (
                <GripVertical className="w-4 h-4 text-muted-foreground shrink-0" />
              )}
              <span className="hebrew-text font-medium" dir="rtl">{word}</span>
              {showResult && (
                <span className="text-xs text-muted-foreground ml-auto">
                  {isCorrect ? "✓" : `→ ${correctAnswer.order[idx]}`}
                </span>
              )}
            </div>
          )
        })}
      </div>
      {!showResult && !disabled && (
        <button
          type="button"
          onClick={reset}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          Перемешать заново
        </button>
      )}
    </div>
  )
}
