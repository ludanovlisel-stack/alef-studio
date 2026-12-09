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

/** A start order that does not already show the solution (a shuffle can land on it by chance) */
function notSolved(order: string[], solution: readonly string[] | undefined): string[] {
  const same = (a: readonly string[]) => !!solution && a.length === solution.length && a.every((x, i) => x === solution[i])
  if (order.length < 2 || !same(order)) return order
  for (let k = 1; k < order.length; k++) {
    const turned = [...order.slice(k), ...order.slice(0, k)]
    if (!same(turned)) return turned
  }
  return order
}

export default function DragOrder({ content, correctAnswer, onAnswer, showResult, userAnswer, disabled }: Props) {
  const [order, setOrder] = useState<string[]>(
    () => userAnswer?.order ?? notSolved(stableShuffle(content.words, true), correctAnswer?.order)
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
    const shuffled = notSolved(shuffle(content.words), correctAnswer?.order)
    setOrder(shuffled)
    onAnswer({ order: shuffled })
  }

  return (
    <div className="space-y-4">
      {content.instruction && (
        <p className="text-small text-lx-muted">{content.instruction}</p>
      )}
      {content.instructionHe && (
        <p className="text-sm text-lx-muted hebrew-text" dir="rtl">{content.instructionHe}</p>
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
                "flex items-center gap-3 px-4 py-3 rounded-chip border text-small",
                isCorrect && "border-lx-glow/75 bg-lx-teal/35 text-lx-text",
                isWrong && "border-lx-coral/75 bg-lx-coral/16 text-lx-text",
                !showResult && dragging === idx && "opacity-50 border-lx-sand",
                !showResult && dragging !== idx && "border-lx-cream/18 bg-lx-deep/42 hover:border-lx-sand/40",
                !disabled && !showResult && "cursor-grab active:cursor-grabbing"
              )}
            >
              {!showResult && (
                <GripVertical className="w-4 h-4 text-lx-muted shrink-0" />
              )}
              <span className="hebrew-text font-medium" dir="rtl">{word}</span>
              {showResult && (
                <span className="text-label text-lx-muted ml-auto">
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
          className="flex items-center gap-1.5 text-label text-lx-muted hover:text-lx-text transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          Перемешать заново
        </button>
      )}
    </div>
  )
}
