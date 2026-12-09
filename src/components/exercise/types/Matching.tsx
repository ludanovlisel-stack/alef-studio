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
      <p className="text-small text-lx-muted">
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
                  isCorrect && "border-lx-glow/75 bg-lx-teal/35 text-lx-text",
                  isWrong && "border-lx-coral/75 bg-lx-coral/16 text-lx-text",
                  isSelected && !showResult && "border-lx-sand bg-lx-sand/14 font-medium",
                  isMatched && !showResult && !isSelected && "border-lx-sand/40 bg-lx-sand/8",
                  !isMatched && !showResult && !isSelected && "border-lx-cream/18 hover:border-lx-cream/42",
                  (disabled || showResult) && "cursor-default"
                )}
                dir="rtl"
              >
                <span className="flex items-center gap-1.5">
                  {isCorrect && <CheckCircle2 className="w-3.5 h-3.5 text-lx-glow shrink-0" />}
                  {isWrong && <XCircle className="w-3.5 h-3.5 text-lx-coral shrink-0" />}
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
                  isCorrect && "border-lx-glow/75 bg-lx-teal/35 text-lx-text",
                  isWrong && "border-lx-coral/75 bg-lx-coral/16 text-lx-text",
                  isUsed && !showResult && "border-lx-sand/40 bg-lx-sand/8",
                  !isUsed && !showResult && "border-lx-cream/18 bg-lx-deep/42 text-lx-text hover:border-lx-cream/42 hover:bg-lx-cream/6",
                  selectedLeft && !isUsed && !showResult && "hover:border-lx-sand hover:bg-lx-sand/8",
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
        <div className="text-label text-lx-muted">
          Совпадений: {matches.size} / {content.pairs.length}
        </div>
      )}
    </div>
  )
}
