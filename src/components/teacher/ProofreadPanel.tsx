"use client"

import { useState, useTransition } from "react"
import { Check, Loader2, SpellCheck, X } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import type { ProofIssue } from "@/lib/proofread"
import { applyLessonFix, proofreadLesson } from "@/server/actions/course-ai"

/** "Проверить иврит": the AI lists mistakes in the lesson, the teacher fixes each one with a click */
export function ProofreadPanel({ lessonId }: { lessonId: string }) {
  const [issues, setIssues] = useState<ProofIssue[] | null>(null)
  const [done, setDone] = useState<Record<number, "fixed" | "skipped">>({})
  const [mended, setMended] = useState(0)
  const [checking, startCheck] = useTransition()
  const [fixing, startFix] = useTransition()
  const fixedCount = Object.values(done).filter((v) => v === "fixed").length + mended

  function check() {
    startCheck(async () => {
      const res = await proofreadLesson(lessonId)
      if (!res.success) { toast.error(res.error); return }
      setIssues(res.data.issues)
      setDone({})
      setMended(res.data.mended)
      if (!res.data.issues.length) toast.success(res.data.mended ? "Перепутанные буквы исправлены, других ошибок не найдено" : "Ошибок не найдено")
    })
  }

  function fix(indexes: number[]) {
    startFix(async () => {
      let ok = 0
      for (const i of indexes) {
        const it = issues![i]
        const res = await applyLessonFix(lessonId, it.wrong, it.right)
        if (res.success) { ok++; setDone((d) => ({ ...d, [i]: "fixed" })) }
      }
      if (ok) toast.success(`Исправлено: ${ok}. Обновите страницу, чтобы увидеть текст в редакторе.`)
    })
  }

  const open = issues?.map((_, i) => i).filter((i) => !done[i]) ?? []

  return (
    <section className="rounded-card border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-small font-medium text-ink"><SpellCheck className="h-4 w-4" /> Проверка иврита</p>
          <p className="text-label text-ink-2">ИИ проверит текст урока, упражнения и карточки: огласовки, род и число, чтение, переводы. Сначала сохраните свои правки.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {open.length > 1 && (
            <button type="button" onClick={() => fix(open)} disabled={fixing}
              className="ds-press inline-flex h-9 items-center gap-2 rounded-full bg-ink px-4 text-small font-medium text-white disabled:opacity-60">
              {fixing && <Loader2 className="h-4 w-4 animate-spin" />} Исправить все ({open.length})
            </button>
          )}
          <button type="button" onClick={check} disabled={checking || fixing}
            className="ds-press inline-flex h-9 items-center gap-2 rounded-full border border-line px-4 text-small font-medium text-ink hover:bg-neutral-soft disabled:opacity-60">
            {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <SpellCheck className="h-4 w-4" />}
            {checking ? "Проверяю… (до минуты)" : issues ? "Проверить ещё раз" : "Проверить иврит"}
          </button>
        </div>
      </div>

      {mended > 0 && (
        <p className="mt-3 rounded-card bg-emerald-50 px-3 py-2 text-small text-emerald-900">
          Сразу исправлены перепутанные буквы (русские или латинские внутри слов) — в {mended} {mended === 1 ? "месте" : "местах"} урока.
        </p>
      )}
      {issues && issues.length > 0 && (
        <ul className="mt-3 space-y-2">
          {issues.map((it, i) => (
            <li key={i} className={cn("rounded-card border px-3 py-2.5", done[i] === "fixed" ? "border-emerald-200 bg-emerald-50" : done[i] === "skipped" ? "border-line opacity-50" : "border-line")}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <p className="font-hebrew text-body text-rose-700 line-through decoration-rose-400" dir="auto">{it.wrong}</p>
                  <p className="font-hebrew text-body text-emerald-800" dir="auto">{it.right}</p>
                  <p className="text-label text-ink-2">{it.reason}</p>
                </div>
                {done[i] ? (
                  <span className="text-label font-medium text-ink-2">{done[i] === "fixed" ? "Исправлено" : "Пропущено"}</span>
                ) : (
                  <div className="flex gap-1">
                    <button type="button" onClick={() => fix([i])} disabled={fixing} aria-label="Исправить"
                      className="ds-press inline-flex h-8 items-center gap-1 rounded-full bg-emerald-600 px-3 text-label font-medium text-white disabled:opacity-60">
                      <Check className="h-3.5 w-3.5" /> Исправить
                    </button>
                    <button type="button" onClick={() => setDone((d) => ({ ...d, [i]: "skipped" }))} aria-label="Пропустить"
                      className="ds-press inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-2 hover:bg-neutral-soft">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {fixedCount > 0 && (
        <button type="button" onClick={() => window.location.reload()} className="mt-3 text-small font-medium text-ink underline underline-offset-2">
          Обновить страницу с исправлениями
        </button>
      )}
    </section>
  )
}
