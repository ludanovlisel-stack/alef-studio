"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowRight, Check, RotateCcw, X } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * A short sample of the lesson exercises, right on the home page, without signing in.
 * Words and vowel marks are from the studio's own beginner lesson. Nothing is sent or saved.
 */

const CARD = { he: "קָפֶה", ru: "кофе", tr: "кафэ́" }
const CHOICE = { he: "חָלָב", tr: "хала́в", options: ["вода", "молоко", "спасибо", "кофе"], answer: "молоко" }
const SENTENCE = { ru: "Кофе с молоком.", tr: "кафэ́ и́м хала́в", words: ["קָפֶה", "עִם", "חָלָב"] }

const STEPS = ["Карточка", "Перевод", "Фраза"] as const

export function TryTask() {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const [built, setBuilt] = useState<number[]>([])
  // The words of the phrase in a fixed mixed order (not random: the same for every visitor and on the server)
  const pool = useMemo(() => [2, 0, 1], [])

  const sentenceDone = built.length === SENTENCE.words.length
  const sentenceRight = sentenceDone && built.every((w, i) => w === i)
  const finished = step === 2 && sentenceRight

  function restart() {
    setStep(0); setFlipped(false); setPicked(null); setBuilt([])
  }

  if (!open) {
    return (
      <div className="relative flex flex-col items-start gap-4 overflow-hidden rounded-[22px] border border-[rgba(229,195,138,0.4)] bg-[linear-gradient(120deg,rgba(229,195,138,0.2),rgba(27,72,64,0.88)_42%,rgba(12,42,38,0.92))] p-5 shadow-[0_20px_50px_rgba(5,18,14,0.35)] sm:flex-row sm:items-center sm:justify-between sm:p-7">
        {/* A big faint aleph, like a watermark on the card */}
        <span aria-hidden="true" lang="he" className="pointer-events-none absolute -bottom-10 end-[30%] font-hebrew text-[180px] leading-none text-[#E5C38A] opacity-[0.07]">א</span>
        <div className="relative">
          <p className="text-label font-semibold uppercase tracking-[0.28em] text-[#E5C38A]">Без регистрации · 1 минута</p>
          <p className="mt-1.5 font-display text-[26px] leading-tight text-lx-text">Попробуйте задание из урока для начинающих</p>
          <p className="mt-1 text-[15px] text-lx-muted">Карточка со словом, выбор перевода и короткая фраза на иврите.</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="lx-btn-sand relative inline-flex h-12 shrink-0 items-center gap-2 rounded-full px-6 text-[15px] font-semibold">
          <span className="sm:hidden">Попробовать задание</span>
          <span className="hidden sm:inline">Попробовать интерактивное задание</span>
          <ArrowRight className="h-4 w-4 shrink-0 rtl:-scale-x-100" />
        </button>
      </div>
    )
  }

  return (
    <section aria-label="Пример интерактивного задания" className="rounded-[20px] border border-[rgba(229,195,138,0.28)] bg-[rgba(12,42,38,0.92)] p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ol className="flex items-center gap-2 text-[13px]" aria-label="Шаги задания">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === step ? "step" : undefined}
              className={cn("rounded-full border px-3 py-1", i === step ? "border-[#E5C38A] text-lx-text" : i < step ? "border-[rgba(229,195,138,0.35)] text-[#E5C38A]" : "border-[rgba(245,233,213,0.14)] text-lx-muted")}>
              {i + 1}. {s}
            </li>
          ))}
        </ol>
        <span className="text-label text-lx-muted">Пример · ничего не сохраняется</span>
      </div>

      <div className="mt-6 min-h-[260px]" aria-live="polite">
        {step === 0 && (
          <div className="flex flex-col items-center text-center">
            <p className="text-[15px] text-lx-muted">Нажмите на карточку, чтобы увидеть перевод</p>
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              aria-pressed={flipped}
              className="mt-4 flex h-[170px] w-full max-w-[340px] flex-col items-center justify-center rounded-2xl border border-[rgba(245,233,213,0.2)] bg-[rgba(27,72,64,0.8)] transition-colors hover:border-[rgba(229,195,138,0.6)]"
            >
              {flipped ? (
                <>
                  <span className="font-display text-[34px] text-lx-text">{CARD.ru}</span>
                  <span className="mt-1 text-[15px] text-lx-muted">{CARD.tr}</span>
                </>
              ) : (
                <span lang="he" dir="rtl" className="font-hebrew text-[56px] leading-none text-[#F5E9D5]">{CARD.he}</span>
              )}
            </button>
            <button type="button" disabled={!flipped} onClick={() => setStep(1)} className="lx-btn-ghost mt-6 inline-flex h-11 items-center gap-2 rounded-full px-5 text-[15px] disabled:opacity-40">
              Дальше <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
            </button>
          </div>
        )}

        {step === 1 && (
          <div className="flex flex-col items-center text-center">
            <p className="text-[15px] text-lx-muted">Что значит это слово?</p>
            <p lang="he" dir="rtl" className="mt-3 font-hebrew text-[52px] leading-none text-[#F5E9D5]">{CHOICE.he}</p>
            <div className="mt-6 grid w-full max-w-[420px] grid-cols-2 gap-2">
              {CHOICE.options.map((o) => {
                const chosen = picked === o
                const right = o === CHOICE.answer
                return (
                  <button
                    key={o}
                    type="button"
                    onClick={() => setPicked(o)}
                    disabled={picked === CHOICE.answer}
                    className={cn(
                      "flex h-12 items-center justify-center gap-2 rounded-xl border text-[15px] transition-colors",
                      chosen && right && "border-[#9fd8ae] bg-[rgba(159,216,174,0.12)] text-lx-text",
                      chosen && !right && "border-[#f0a99c] bg-[rgba(240,169,156,0.1)] text-lx-text",
                      !chosen && "border-[rgba(245,233,213,0.18)] text-lx-text hover:border-[rgba(229,195,138,0.6)]",
                    )}
                  >
                    {chosen && (right ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />)} {o}
                  </button>
                )
              })}
            </div>
            <p className="mt-3 h-6 text-small text-lx-muted">
              {picked === CHOICE.answer ? `Верно: ${CHOICE.he} (${CHOICE.tr}) — молоко` : picked ? "Не совсем — попробуйте ещё раз" : ""}
            </p>
            <button type="button" disabled={picked !== CHOICE.answer} onClick={() => setStep(2)} className="lx-btn-ghost mt-3 inline-flex h-11 items-center gap-2 rounded-full px-5 text-[15px] disabled:opacity-40">
              Дальше <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col items-center text-center">
            <p className="text-[15px] text-lx-muted">Соберите на иврите: <b className="font-semibold text-lx-text">«{SENTENCE.ru}»</b> Иврит читается справа налево.</p>
            <div dir="rtl" lang="he" className="mt-5 flex min-h-[64px] w-full max-w-[460px] flex-wrap items-center justify-center gap-2 rounded-2xl border border-dashed border-[rgba(245,233,213,0.25)] px-3 py-3">
              {built.length === 0 && <span dir="ltr" className="text-small text-lx-muted">Нажимайте слова по порядку</span>}
              {built.map((w, i) => (
                <button key={`${w}-${i}`} type="button" onClick={() => !sentenceRight && setBuilt((b) => b.filter((_, k) => k !== i))}
                  className="rounded-lg border border-[rgba(229,195,138,0.5)] bg-[rgba(229,195,138,0.1)] px-3 py-1.5 font-hebrew text-[26px] text-[#F5E9D5]">
                  {SENTENCE.words[w]}
                </button>
              ))}
            </div>
            <div dir="rtl" lang="he" className="mt-4 flex flex-wrap justify-center gap-2">
              {pool.filter((w) => !built.includes(w)).map((w) => (
                <button key={w} type="button" onClick={() => setBuilt((b) => [...b, w])}
                  className="rounded-lg border border-[rgba(245,233,213,0.2)] bg-[rgba(27,72,64,0.8)] px-3 py-1.5 font-hebrew text-[26px] text-[#F5E9D5] hover:border-[rgba(229,195,138,0.6)]">
                  {SENTENCE.words[w]}
                </button>
              ))}
            </div>
            <p className="mt-4 min-h-6 text-small text-lx-muted">
              {sentenceRight ? `Отлично! ${SENTENCE.words.join(" ")} — ${SENTENCE.tr}` : sentenceDone ? "Порядок другой — нажмите на слово, чтобы убрать его" : ""}
            </p>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-[rgba(245,233,213,0.1)] pt-5 sm:flex-row">
        <button type="button" onClick={restart} className="inline-flex items-center gap-2 text-small text-lx-muted hover:text-lx-text">
          <RotateCcw className="h-4 w-4" /> Начать заново
        </button>
        {finished ? (
          <Link href="#contact" className="lx-btn-sand inline-flex h-11 items-center gap-2 rounded-full px-5 text-[15px] font-semibold">
            Продолжить на пробном занятии <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
          </Link>
        ) : (
          <span className="text-[13px] text-lx-muted">В уроках таких заданий больше — с автопроверкой</span>
        )}
      </div>
    </section>
  )
}
