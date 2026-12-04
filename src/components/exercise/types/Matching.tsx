"use client"

import { useState, useCallback } from "react"
import type { MatchingContent, MatchingAnswer } from "@/types/exercise"
import { stableShuffle } from "@/lib/shuffle"
import { cn } from "@/lib/utils"
import { CheckCircle2, XCircle } from "lucide-react"

interface Props {
  content: MatchingContent
  correctAnswer: MatchingAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  userAnswer?: MatchingAnswer
  disabled?: boolean
}

export default function Matching({ content, correctAnswer, onAnswer, showResult, userAnswer, disabled }: Props) {
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null)
  const [matches, setMatches] = useState<Map<string, string>>(
    new Map((userAnswer?.pairs ?? []).map((p) => [p.left, p.right]))
  )

  const [shuffledRights] = useState(() => stableShuffle(content.pairs.map((p) => p.right), true))

  const handleLeft = useCallback((left: string) => {
    if (disabled || showResult) return
    setSelectedLeft(left)
  }, [disabled, showResult])

  const handleRight = useCallback((right: string) => {
    if (disabled || showResult || !selectedLeft) return
    const next = new Map(matches)
    // Remove any existing match for this right
    for (const [k, v] of next) {
      if (v === right) next.delete(k)
    }
    next.set(selectedLeft, right)
    setMatches(next)
    setSelectedLeft(null)
    onAnswer({ pairs: [...next].map(([left, r]) => ({ left, right: r })) })
  }, [disabled, showResult, selectedLeft, matches, onAnswer])

  const correctMap = new Map(correctAnswer.pairs.map((p) => [p.left, p.right]))

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {selectedLeft ? `Выбрано: «${selectedLeft}» — теперь нажмите на пару справа` : "Нажмите на левый элемент, затем на правый"}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          {content.pairs.map(({ left }) => {
            const isMatched = matches.has(left)
            const isSelected = selectedLeft === left
            const matchedRight = matches.get(left)
            const isCorrect = showResult && matchedRight === correctMap.get(left)
            const isWrong = showResult && isMatched && !isCorrect

            return (
              <button
                key={left}
                type="button"
                onClick={() => handleLeft(left)}
                disabled={disabled || !!showResult}
                className={cn(
                  "w-full text-left px-3 py-2.5 rounded-lg border text-sm transition-all hebrew-text",
                  isCorrect && "border-green-500 bg-green-50 text-green-800",
                  isWrong && "border-red-400 bg-red-50 text-red-800",
                  isSelected && !showResult && "border-primary bg-primary/10 font-medium",
                  isMatched && !showResult && !isSelected && "border-primary/40 bg-primary/5",
                  !isMatched && !showResult && !isSelected && "border-border hover:border-primary/50",
                  (disabled || showResult) && "cursor-default"
                )}
                dir="rtl"
              >
                <span className="flex items-center gap-1.5">
                  {isCorrect && <CheckCircle2 className="w-3.5 h-3.5 text-green-600 shrink-0" />}
                  {isWrong && <XCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />}
                  {left}
                </span>
              </button>
            )
          })}
        </div>
        <div className="space-y-2">
          {shuffledRights.map((right) => {
            const isUsed = [...matches.values()].includes(right)
            const matchedLeft = [...matches.entries()].find(([, v]) => v === right)?.[0]
            const isCorrect = showResult && matchedLeft ? correctMap.get(matchedLeft) === right : false
            const isWrong = showResult && isUsed && !isCorrect

            return (
              <button
                key={right}
                type="button"
                onClick={() => handleRight(right)}
                disabled={disabled || !!showResult}
                className={cn(
                  "w-full text-left px-3 py-2.5 rounded-lg border text-sm transition-all hebrew-text",
                  isCorrect && "border-green-500 bg-green-50 text-green-800",
                  isWrong && "border-red-400 bg-red-50 text-red-800",
                  isUsed && !showResult && "border-primary/40 bg-primary/5",
                  !isUsed && !showResult && "border-border hover:border-primary/50 hover:bg-muted/50",
                  selectedLeft && !isUsed && !showResult && "hover:border-primary hover:bg-primary/5",
                  (disabled || showResult) && "cursor-default"
                )}
                dir="rtl"
              >
                {right}
              </button>
            )
          })}
        </div>
      </div>
      {/* Connections summary */}
      {matches.size > 0 && !showResult && (
        <div className="text-xs text-muted-foreground">
          Совпадений: {matches.size} / {content.pairs.length}
        </div>
      )}
    </div>
  )
}
