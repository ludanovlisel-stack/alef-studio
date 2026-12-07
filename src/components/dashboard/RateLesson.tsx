"use client"

import { useState, useSyncExternalStore, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Star, X } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { FEEDBACK_COMMENT_MAX } from "@/lib/lesson-ticket"
import { submitLessonFeedback } from "@/server/actions/lesson-feedback"
import { LocalDateTime } from "@/components/calendar/LocalTime"

const WORDS = ["", "Плохо", "Так себе", "Нормально", "Хорошо", "Отлично"]
const skipKey = (id: string) => `lx.rate.skip.${id}`
const noSubscribe = () => () => {}

/** «Как прошёл урок?»: 1–5 stars and an optional comment; only the teacher sees the answer */
export function RateLesson({ lesson }: { lesson: { eventId: string; title: string; iso: string } }) {
  const router = useRouter()
  const skippedBefore = useSyncExternalStore(noSubscribe, () => localStorage.getItem(skipKey(lesson.eventId)) === "1", () => false)
  const [hidden, setHidden] = useState(false)
  const [stars, setStars] = useState(0)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState("")
  const [done, setDone] = useState(false)
  const [pending, startTransition] = useTransition()

  if (skippedBefore || hidden) return null

  function skip() {
    try { localStorage.setItem(skipKey(lesson.eventId), "1") } catch { /* private mode: hide for this visit only */ }
    setHidden(true)
  }

  function send() {
    if (!stars) return
    startTransition(async () => {
      const r = await submitLessonFeedback({ eventId: lesson.eventId, stars, comment: comment.trim() || undefined })
      if (r.success) {
        setDone(true)
        router.refresh()
      } else {
        toast.error(r.error)
      }
    })
  }

  if (done) {
    return (
      <section className="lx-glass lx-rim mt-4 flex items-center gap-3 p-5" aria-live="polite">
        <Star className="h-6 w-6 shrink-0 fill-lx-sand text-lx-sand" aria-hidden="true" />
        <p className="text-[15px] text-lx-cream">Спасибо! Оценку видит только преподаватель.</p>
      </section>
    )
  }

  const shown = hover || stars
  return (
    <section className="lx-glass lx-rim relative mt-4 p-5 sm:p-6" aria-labelledby="rate-title">
      <button type="button" onClick={skip} aria-label="Не сейчас" className="absolute end-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-lx-muted hover:bg-[rgba(246,230,204,0.1)] hover:text-lx-cream">
        <X className="h-4 w-4" />
      </button>
      <h2 id="rate-title" className="pe-10 text-[26px] leading-tight text-lx-text">Как прошёл урок?</h2>
      <p className="mt-1 text-[14px] text-lx-muted">
        <span className="text-lx-cream">{lesson.title}</span> · <span className="first-letter:uppercase"><LocalDateTime iso={lesson.iso} /></span>
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <div role="radiogroup" aria-label="Оценка урока" className="flex gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={stars === n}
              aria-label={`${n} из 5 — ${WORDS[n]}`}
              onClick={() => setStars(n)}
              onMouseEnter={() => setHover(n)}
              className="rounded-lg p-1 transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-lx-sand"
            >
              <Star
                className={cn("h-9 w-9", n <= shown ? "fill-lx-sand text-lx-sand drop-shadow-[0_0_8px_rgba(223,189,145,0.45)]" : "text-[rgba(246,230,204,0.35)]")}
                strokeWidth={1.4}
              />
            </button>
          ))}
        </div>
        <span className="min-w-[90px] text-[15px] text-lx-cream">{WORDS[shown]}</span>
      </div>

      {stars > 0 && (
        <div className="mt-4">
          <label htmlFor="rate-comment" className="text-[14px] text-lx-cream">Комментарий — по желанию</label>
          <textarea
            id="rate-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value.slice(0, FEEDBACK_COMMENT_MAX))}
            rows={3}
            placeholder="Что понравилось, что было трудно, чего хочется больше…"
            className="mt-1.5 w-full resize-none rounded-2xl border border-[rgba(246,230,204,0.22)] bg-[rgba(4,31,36,0.45)] px-4 py-3 text-[15px] text-lx-text placeholder:text-lx-muted/70 focus:border-lx-sand focus:outline-none"
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={send}
              disabled={pending}
              data-paw
              className="lx-btn-sand inline-flex h-12 items-center justify-center rounded-full px-6 text-[15px] font-semibold disabled:opacity-60"
            >
              {pending ? "Отправляю…" : "Отправить"}
            </button>
            <span className="text-[12.5px] text-lx-muted">Оценку и комментарий видит только преподаватель.</span>
          </div>
        </div>
      )}
    </section>
  )
}
