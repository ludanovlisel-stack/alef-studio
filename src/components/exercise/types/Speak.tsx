"use client"

import { useState } from "react"
import type { SpeakAnswer, SpeakContent } from "@/types/exercise"
import { compareSpoken } from "@/lib/speech-check"
import { cn } from "@/lib/utils"
import { useVoiceInput } from "../useVoiceInput"
import VoiceButton from "../VoiceButton"

interface Props {
  content: SpeakContent
  correctAnswer: SpeakAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  disabled?: boolean
}

/**
 * Say a phrase aloud. The recording is turned into text (by the site's speech service, or by the browser
 * when the site has none) and each word of the phrase is marked as heard or not. Any number of tries.
 */
export default function Speak({ content, correctAnswer, onAnswer, showResult, disabled }: Props) {
  const phrase = correctAnswer.phrase || content.phrase
  const [heard, setHeard] = useState<string | null>(null)
  const voice = useVoiceInput((t) => {
    setHeard(t)
    onAnswer({ heard: t })
  })

  const result = heard ? compareSpoken(phrase, heard) : null

  return (
    <div className="space-y-4">
      <p className="text-sm text-lx-cream/85">Нажмите «Записать», скажите фразу вслух и нажмите «Стоп».</p>

      <div className="rounded-2xl border border-[rgba(246,230,204,0.14)] bg-[rgba(4,31,36,0.35)] px-4 py-5 text-center">
        <p dir="rtl" lang="he" className="font-hebrew text-[28px] leading-[1.6] text-lx-text sm:text-[32px]">
          {(result?.words ?? phrase.split(/\s+/).map((text) => ({ text, ok: null as boolean | null }))).map((w, i) => (
            <span key={i}>
              <span
                className={cn(
                  "rounded-md px-0.5 transition-colors",
                  w.ok === true && "text-lx-glow",
                  w.ok === false && "text-lx-coral underline decoration-wavy decoration-1 underline-offset-[6px]",
                )}
              >
                {w.text}
              </span>{" "}
            </span>
          ))}
        </p>
        {content.ru && <p className="mt-1 text-sm text-lx-muted">{content.ru}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <VoiceButton voice={voice} disabled={disabled || !!showResult} again={!!heard} />
      </div>

      {voice.error && <p role="alert" className="text-sm text-lx-coral">{voice.error}</p>}

      {result && (
        <div className="space-y-1 text-sm" aria-live="polite">
          <p className="text-lx-text">
            Узнано слов: <strong>{result.right} из {result.total}</strong>
          </p>
          <p className="text-lx-muted">
            Распознано: «<span dir="rtl" lang="he">{heard}</span>»
          </p>
          {result.right < result.total && !showResult && (
            <p className="text-lx-muted">Красным отмечены слова, которые программа не узнала. Можно записать ещё раз.</p>
          )}
        </div>
      )}
    </div>
  )
}
