"use client"

import { useState, useCallback } from "react"
import { reviewFlashcard } from "@/server/actions/flashcards"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import { CheckCircle2, RotateCcw } from "lucide-react"

interface FlashcardWithProgress {
  id: string
  wordHe: string
  wordHeVowels: string | null
  translationRu: string
  partOfSpeech: string | null
  exampleHe: string | null
  exampleRu: string | null
  progress: { easeFactor: number; interval: number; repetitions: number; dueDate: Date } | null
}

interface Props {
  cards: FlashcardWithProgress[]
  /** Preview and «Показать ученику»: answers are not saved */
  noSave?: boolean
}

export function FlashcardStudyClient({ cards, noSave = false }: Props) {
  const [queue, setQueue] = useState(cards)
  const [current, setCurrent] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [sessionDone, setSessionDone] = useState(false)
  const [reviewed, setReviewed] = useState(0)

  const card = queue[current]

  const handleFlip = useCallback(() => setFlipped((f) => !f), [])

  async function handleQuality(quality: number) {
    if (!card || submitting) return
    setSubmitting(true)

    if (!noSave) {
      const res = await reviewFlashcard(card.id, quality)
      if (!res.success) toast.error("Не удалось сохранить")
    }

    setReviewed((r) => r + 1)

    const next = current + 1
    if (next >= queue.length) {
      setSessionDone(true)
    } else {
      setCurrent(next)
      setFlipped(false)
    }

    setSubmitting(false)
  }

  if (sessionDone) {
    return (
      <div className="lx-glass lx-rim py-16 text-center">
        <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-lx-glow" strokeWidth={1.5} />
        <p className="mb-1 font-display text-[28px] text-lx-text">Сессия завершена!</p>
        <p className="text-sm text-muted-foreground mb-4">Вы повторили {reviewed} карточек</p>
        <Button variant="outline" size="sm" onClick={() => { setCurrent(0); setFlipped(false); setSessionDone(false); setReviewed(0) }}>
          <RotateCcw className="w-4 h-4 mr-2" /> Начать снова
        </Button>
      </div>
    )
  }

  if (!card) return null

  return (
    <div className="space-y-4">
      {/* Progress */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{current + 1} / {queue.length}</span>
        <div className="flex gap-1">
          {queue.map((_, i) => (
            <div key={i} className={cn("h-1.5 w-6 rounded-full", i < current ? "bg-lx-glow" : i === current ? "bg-lx-sand" : "bg-[rgba(246,230,204,0.15)]")} />
          ))}
        </div>
      </div>

      {/* Card */}
      <div
        className={cn(
          "lx-glass lx-rim relative min-h-[280px] cursor-pointer select-none transition-all duration-300",
          flipped ? "!border-[rgba(246,220,170,0.5)] shadow-[0_0_40px_rgba(223,189,145,0.2)]" : "hover:-translate-y-0.5 hover:!border-[rgba(246,230,204,0.35)]"
        )}
        onClick={handleFlip}
      >
        <div className="absolute top-3 right-3 text-xs text-muted-foreground">
          {flipped ? "нажмите ещё раз" : "нажмите чтобы перевернуть"}
        </div>

        {!flipped ? (
          /* Front — Hebrew */
          <div className="flex flex-col items-center justify-center h-full min-h-[280px] p-8 gap-3">
            <p className="hebrew-text text-5xl font-bold leading-relaxed text-lx-text drop-shadow-[0_0_18px_rgba(246,220,170,0.35)]" dir="rtl">{card.wordHe}</p>
            {card.wordHeVowels && card.wordHeVowels !== card.wordHe && (
              <p className="text-2xl hebrew-nikud text-muted-foreground" dir="rtl">{card.wordHeVowels}</p>
            )}
            {card.partOfSpeech && (
              <span className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground">{card.partOfSpeech}</span>
            )}
          </div>
        ) : (
          /* Back — Translation + example */
          <div className="flex flex-col justify-center min-h-[280px] p-8 gap-4">
            <div className="text-center">
              <p className="mb-1 font-display text-[36px] text-lx-text">{card.translationRu}</p>
              <p className="text-2xl text-muted-foreground hebrew-text" dir="rtl">{card.wordHe}</p>
            </div>
            {card.exampleHe && (
              <div className="space-y-1 rounded-[16px] border border-[rgba(246,230,204,0.12)] bg-[rgba(4,31,36,0.45)] p-3">
                <p className="text-base hebrew-text leading-loose text-foreground" dir="rtl">{card.exampleHe}</p>
                {card.exampleRu && <p className="text-sm text-muted-foreground italic">{card.exampleRu}</p>}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Buttons — only shown when flipped */}
      {flipped && (
        <div className="grid grid-cols-3 gap-2">
          <Button
            variant="outline"
            className="border-red-200 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
            onClick={() => handleQuality(0)}
            disabled={submitting}
          >
            <span className="text-lg mr-1">😕</span>
            Не помню
          </Button>
          <Button
            variant="outline"
            className="border-yellow-200 text-yellow-700 hover:bg-yellow-50 dark:border-yellow-800 dark:text-yellow-400"
            onClick={() => handleQuality(1)}
            disabled={submitting}
          >
            <span className="text-lg mr-1">🤔</span>
            Сложно
          </Button>
          <Button
            variant="outline"
            className="border-green-200 text-green-700 hover:bg-green-50 dark:border-green-800 dark:text-green-400"
            onClick={() => handleQuality(3)}
            disabled={submitting}
          >
            <span className="text-lg mr-1">✅</span>
            Легко
          </Button>
        </div>
      )}

      {!flipped && (
        <Button variant="outline" className="w-full" onClick={handleFlip}>
          Показать перевод
        </Button>
      )}
    </div>
  )
}
