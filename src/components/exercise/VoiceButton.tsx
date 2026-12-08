"use client"

import { Loader2, Mic, Square, RotateCcw } from "lucide-react"
import type { useVoiceInput } from "./useVoiceInput"

type Voice = ReturnType<typeof useVoiceInput>

/** «Записать» / «Стоп» with a clock, or a note when this browser cannot check speech at all */
export default function VoiceButton({ voice, disabled, again }: { voice: Voice; disabled?: boolean; again?: boolean }) {
  const { engine, phase, seconds, start, stop } = voice
  if (engine === "none") {
    return (
      <p className="text-sm text-lx-coral">
        В этом браузере проверка голоса не работает. Откройте сайт в Chrome (на компьютере или Android) или в Safari на iPhone.
      </p>
    )
  }
  if (phase === "recording") {
    return (
      <button
        type="button"
        onClick={stop}
        className="inline-flex h-12 items-center gap-2 rounded-full border border-[rgba(216,148,137,0.7)] bg-[rgba(216,148,137,0.18)] px-5 text-[15px] font-semibold text-lx-text"
      >
        <Square className="h-4 w-4 fill-current text-lx-coral" aria-hidden="true" />
        Стоп
        <span className="tabular-nums text-lx-muted">0:{String(seconds).padStart(2, "0")}</span>
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-lx-coral" aria-hidden="true" />
      </button>
    )
  }
  return (
    <button
      type="button"
      onClick={start}
      disabled={disabled || engine === "loading" || phase === "working"}
      className="inline-flex h-12 items-center gap-2 rounded-full border border-[rgba(223,189,145,0.55)] bg-[rgba(223,189,145,0.12)] px-5 text-[15px] font-semibold text-lx-text transition-colors hover:bg-[rgba(223,189,145,0.2)] disabled:opacity-50"
    >
      {phase === "working" || engine === "loading" ? (
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      ) : again ? (
        <RotateCcw className="h-5 w-5 text-lx-sand" aria-hidden="true" />
      ) : (
        <Mic className="h-5 w-5 text-lx-sand" aria-hidden="true" />
      )}
      {phase === "working" ? "Проверяю…" : again ? "Записать ещё раз" : "Записать"}
    </button>
  )
}
