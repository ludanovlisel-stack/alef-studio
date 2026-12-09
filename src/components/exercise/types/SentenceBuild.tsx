"use client"

import { useState } from "react"
import type { SentenceBuildContent, SentenceBuildAnswer } from "@/types/exercise"
import { shuffle, stableShuffle } from "@/lib/shuffle"
import { cn } from "@/lib/utils"
import { X, RotateCcw } from "lucide-react"

interface Props {
  content: SentenceBuildContent
  correctAnswer: SentenceBuildAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  userAnswer?: SentenceBuildAnswer
  disabled?: boolean
}

export default function SentenceBuild({ content, correctAnswer, onAnswer, showResult, userAnswer, disabled }: Props) {
  const [available, setAvailable] = useState<string[]>(
    userAnswer ? [] : stableShuffle(content.words, true)
  )
  const [sentence, setSentence] = useState<string[]>(
    userAnswer?.sentence.split(" ").filter(Boolean) ?? []
  )

  function addWord(word: string, idx: number) {
    if (disabled || showResult) return
    const next = [...sentence, word]
    setSentence(next)
    setAvailable((av) => { const a = [...av]; a.splice(idx, 1); return a })
    onAnswer({ sentence: next.join(" ") })
  }

  function removeWord(idx: number) {
    if (disabled || showResult) return
    const word = sentence[idx]
    setSentence((s) => { const n = [...s]; n.splice(idx, 1); return n })
    setAvailable((av) => [...av, word])
    onAnswer({ sentence: sentence.filter((_, i) => i !== idx).join(" ") })
  }

  function reset() {
    setAvailable(shuffle(content.words))
    setSentence([])
    onAnswer({ sentence: "" })
  }

  const userSentence = sentence.join(" ")
  const correctStr = correctAnswer.sentence
  const alts = correctAnswer.alternatives ?? []
  const isCorrect = showResult && (
    userSentence.trim() === correctStr.trim() ||
    alts.some((a) => a.trim() === userSentence.trim())
  )
  // A Hebrew sentence is assembled right to left: its first word sits on the right
  const sentenceDir = content.words.some((w) => /[א-ת]/.test(w)) ? "rtl" : "ltr"

  return (
    <div className="space-y-4">
      {content.instruction && (
        <p className="text-small text-lx-muted">{content.instruction}</p>
      )}

      {/* Sentence area */}
      <div dir={sentenceDir} className={cn(
        "min-h-14 p-3 rounded-chip border-2 border-dashed flex flex-wrap gap-2 items-start",
        showResult && isCorrect && "border-lx-glow/60 bg-lx-teal/25",
        showResult && !isCorrect && "border-lx-coral/75 bg-lx-coral/16",
        !showResult && "border-lx-sand/30 bg-lx-deep/30"
      )}>
        {sentence.length === 0 && (
          <p dir="ltr" className="text-small text-lx-muted">Нажимайте на слова ниже, чтобы составить предложение</p>
        )}
        {sentence.map((word, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => removeWord(idx)}
            disabled={disabled || !!showResult}
            className={cn(
              "px-3 py-1.5 rounded-md border text-sm font-medium flex items-center gap-1.5 hebrew-text",
              showResult && isCorrect && "border-lx-glow/75 bg-lx-teal/35 text-lx-text",
              showResult && !isCorrect && "border-lx-coral/75 bg-lx-coral/16 text-lx-text",
              !showResult && "border-lx-sand bg-lx-sand/14 hover:bg-lx-sand/22"
            )}
            dir="rtl"
          >
            {word}
            {!showResult && <X className="w-3 h-3" />}
          </button>
        ))}
      </div>

      {/* Available words */}
      {!showResult && (
        <div className="flex flex-wrap gap-2">
          {available.map((word, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => addWord(word, idx)}
              disabled={disabled}
              className="px-3 py-1.5 rounded-md border border-lx-cream/18 bg-lx-deep/42 hover:border-lx-cream/42 hover:bg-lx-cream/6 text-sm hebrew-text transition-colors"
              dir="rtl"
            >
              {word}
            </button>
          ))}
        </div>
      )}

      {showResult && (
        <div className="text-small text-lx-muted">
          <span className="font-medium">Правильно: </span>
          <span className="hebrew-text" dir="rtl">{correctStr}</span>
        </div>
      )}

      {!showResult && sentence.length > 0 && (
        <button
          type="button"
          onClick={reset}
          className="flex items-center gap-1.5 text-label text-lx-muted hover:text-lx-text"
        >
          <RotateCcw className="w-3 h-3" /> Начать заново
        </button>
      )}
    </div>
  )
}
