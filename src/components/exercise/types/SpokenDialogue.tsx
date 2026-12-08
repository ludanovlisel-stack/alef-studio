"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronLeft, Eye, Loader2, Volume2 } from "lucide-react"
import type { DialogueAnswer, DialogueContent } from "@/types/exercise"
import { compareSpoken, SPOKEN_PASS } from "@/lib/speech-check"
import { cn } from "@/lib/utils"
import { useVoiceInput } from "../useVoiceInput"
import VoiceButton from "../VoiceButton"

interface Props {
  exerciseId: string
  content: DialogueContent
  correctAnswer: DialogueAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  disabled?: boolean
}

/**
 * A conversation the student takes part in: the other speaker's lines are voiced one by one, and at each of
 * the student's lines they say their answer aloud (the Russian hint says what to say). Any number of tries;
 * «Дальше» moves on once something was said.
 */
export default function SpokenDialogue({ exerciseId, content, correctAnswer, onAnswer, showResult, disabled }: Props) {
  const lines = content.lines
  const blankOf = lines.map((l, i) => (l.isBlank ? lines.slice(0, i).filter((x) => x.isBlank).length : -1))
  const [step, setStep] = useState(0)
  const [heard, setHeard] = useState<string[]>(() => Array(correctAnswer.answers.length).fill(""))
  const [shown, setShown] = useState<Record<number, boolean>>({})
  const [playing, setPlaying] = useState<number | null>(null)
  const [loadingAudio, setLoadingAudio] = useState<number | null>(null)
  const [audioError, setAudioError] = useState(false)
  const urls = useRef<Record<number, string>>({})
  const player = useRef<HTMLAudioElement | null>(null)

  const done = showResult || step >= lines.length
  const current = done ? -1 : step
  const currentBlank = current >= 0 ? blankOf[current] : -1

  const voice = useVoiceInput((t) => {
    if (currentBlank < 0) return
    const next = [...heard]
    next[currentBlank] = t
    setHeard(next)
    onAnswer({ answers: next })
  })

  async function play(i: number, thenNext = false) {
    player.current?.pause()
    try {
      let url = urls.current[i]
      if (!url) {
        setLoadingAudio(i)
        const res = await fetch(`/api/exercises/${encodeURIComponent(exerciseId)}/line-audio?line=${i}`)
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data.url) throw new Error(data.error ?? "no audio")
        url = urls.current[i] = String(data.url)
      }
      const audio = new Audio(url)
      player.current = audio
      setPlaying(i)
      audio.onended = () => {
        setPlaying(null)
        if (thenNext) setStep((s) => (s === i ? s + 1 : s))
      }
      await audio.play()
    } catch {
      // No sound (autoplay blocked, no voice yet): the line is still there to read, «Дальше» goes on
      setPlaying(null)
      setAudioError(true)
    } finally {
      setLoadingAudio(null)
    }
  }

  // The other speaker's line plays by itself when it comes up, and the dialogue goes on after it
  useEffect(() => {
    if (current >= 0 && !lines[current].isBlank) void play(current, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current])

  useEffect(() => () => player.current?.pause(), [])

  const locked = disabled || !!showResult

  return (
    <div className="space-y-4">
      {content.context && (
        <p className="border-s-2 border-[rgba(223,189,145,0.6)] ps-3 text-sm italic text-lx-cream/85">{content.context}</p>
      )}
      {!done && (
        <p className="text-sm text-lx-cream/85">
          Слушайте собеседника и отвечайте вслух: нажмите «Записать», скажите свою реплику и нажмите «Стоп».
        </p>
      )}

      <div className="space-y-2.5">
        {lines.slice(0, done ? lines.length : step + 1).map((line, i) => {
          const b = blankOf[i]
          const said = b >= 0 ? heard[b] : ""
          const expected = b >= 0 ? correctAnswer.answers[b] ?? line.text : line.text
          const check = b >= 0 && said ? compareSpoken(expected, said) : null
          const isCurrent = i === current
          const reveal = done || shown[i] || !line.hint

          return (
            <div key={i} className="flex items-start gap-3">
              <span className="flex w-20 shrink-0 items-center justify-end gap-2 pt-2 text-xs font-semibold text-lx-sand">
                <span className="truncate">{line.speaker}</span>
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[rgba(246,230,204,0.45)] bg-[radial-gradient(circle_at_35%_30%,rgba(249,220,174,0.45),rgba(16,73,75,0.7))] text-[11px] text-lx-text">
                  {line.speaker?.trim().charAt(0)}
                </span>
              </span>

              {!line.isBlank ? (
                <div className="flex flex-1 items-start gap-2">
                  <p className="flex-1 rounded-[16px] border border-[rgba(131,198,190,0.28)] bg-[linear-gradient(135deg,rgba(131,198,190,0.16),rgba(8,52,55,0.55))] px-4 py-2.5 text-[19px] hebrew-text text-lx-text" dir="rtl">
                    {line.text}
                  </p>
                  <button
                    type="button"
                    onClick={() => play(i)}
                    aria-label="Послушать реплику"
                    className={cn(
                      "mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[rgba(223,189,145,0.45)] text-lx-sand",
                      playing === i && "bg-[rgba(223,189,145,0.2)]",
                    )}
                  >
                    {loadingAudio === i ? <Loader2 className="h-4 w-4 animate-spin" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                </div>
              ) : (
                <div
                  className={cn(
                    "flex-1 space-y-2 rounded-[16px] border px-4 py-3",
                    check && check.score >= SPOKEN_PASS && "border-[rgba(131,198,190,0.75)] bg-[rgba(40,124,121,0.2)]",
                    check && check.score < SPOKEN_PASS && "border-[rgba(216,148,137,0.6)] bg-[rgba(216,148,137,0.1)]",
                    !check && "border-dashed border-[rgba(223,189,145,0.55)] bg-[rgba(4,31,36,0.55)]",
                  )}
                >
                  {line.hint && <p className="text-sm text-lx-cream/90">{line.hint}</p>}
                  {reveal ? (
                    <p dir="rtl" lang="he" className="text-[19px] hebrew-text leading-[1.7] text-lx-text">
                      {(check?.words ?? expected.split(/\s+/).map((text) => ({ text, ok: null as boolean | null }))).map((w, k) => (
                        <span key={k}>
                          <span className={cn(w.ok === true && "text-lx-glow", w.ok === false && "text-lx-coral underline decoration-wavy decoration-1 underline-offset-[6px]")}>
                            {w.text}
                          </span>{" "}
                        </span>
                      ))}
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShown({ ...shown, [i]: true })}
                      className="inline-flex items-center gap-1.5 text-xs text-lx-sand underline-offset-4 hover:underline"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Подсказка на иврите
                    </button>
                  )}
                  {said && (
                    <p className="text-xs text-lx-muted">
                      Распознано: «<span dir="rtl" lang="he">{said}</span>»{check ? ` — узнано ${check.right} из ${check.total} слов` : ""}
                    </p>
                  )}
                  {isCurrent && !locked && (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <VoiceButton voice={voice} again={!!said} />
                      {said && voice.phase === "idle" && (
                        <button
                          type="button"
                          onClick={() => setStep(i + 1)}
                          className="inline-flex h-12 items-center gap-1.5 rounded-full border border-[rgba(131,198,190,0.6)] px-5 text-[15px] font-semibold text-lx-text"
                        >
                          Дальше <ChevronLeft className="h-4 w-4 rotate-180" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                  {isCurrent && voice.error && <p role="alert" className="text-sm text-lx-coral">{voice.error}</p>}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {current >= 0 && !lines[current].isBlank && playing !== current && loadingAudio !== current && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setStep(current + 1)}
            disabled={locked}
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[rgba(131,198,190,0.6)] px-5 text-[15px] font-semibold text-lx-text disabled:opacity-50"
          >
            Дальше <ChevronLeft className="h-4 w-4 rotate-180" aria-hidden="true" />
          </button>
          {audioError && <span className="text-xs text-lx-muted">Звук не включился — нажмите на динамик рядом с репликой</span>}
        </div>
      )}

      {done && !showResult && (
        <p className="text-sm text-lx-cream/85">Диалог закончен. Нажмите «Проверить», чтобы увидеть результат.</p>
      )}
    </div>
  )
}
