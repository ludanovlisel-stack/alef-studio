"use client"

import { useState } from "react"
import { Check, Loader2, UserCheck } from "lucide-react"
import type { ShownTest } from "@/server/services/diagnostic-show"
import { saveShowDiagnostic } from "@/server/actions/diagnostic-teacher"

export interface ShowStudent { id: string; name: string }

/**
 * «Сохранить ученику» under the result. The screen is shared with the student, so the list of the others is never
 * shown: the teacher types a name, and only the matching ones appear.
 */
export function SaveShownResult({ students, test, preset, levelLabel }: { students: ShowStudent[]; test: ShownTest; preset?: string; levelLabel: string }) {
  const [picked, setPicked] = useState<ShowStudent | null>(() => students.find((s) => s.id === preset) ?? null)
  const [query, setQuery] = useState("")
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle")
  const [error, setError] = useState<string | null>(null)

  const q = query.trim().toLowerCase()
  const found = q.length < 2 ? [] : students.filter((s) => s.name.toLowerCase().split(/\s+/).some((part) => part.startsWith(q)) || s.name.toLowerCase().startsWith(q)).slice(0, 5)

  async function save() {
    if (!picked || state === "saving") return
    setState("saving")
    setError(null)
    const res = await saveShowDiagnostic(picked.id, test).catch(() => ({ success: false, error: "Проверьте интернет и попробуйте ещё раз" }))
    if (res.success) return setState("saved")
    setState("idle")
    setError(res.error ?? "Не получилось сохранить")
  }

  if (state === "saved") {
    return (
      <p role="status" className="mx-auto flex max-w-sm items-center justify-center gap-2 rounded-2xl border border-line px-4 py-3 text-sm text-ink">
        <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> Сохранено: {picked?.name}, уровень «{levelLabel}»
      </p>
    )
  }

  return (
    <div className="mx-auto max-w-sm space-y-2 rounded-2xl border border-line px-4 py-4 text-start">
      {picked ? (
        <>
          <p className="text-sm text-ink">Записать результат в карточку: <b>{picked.name}</b></p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={save} disabled={state === "saving"} className="ds-press lx-btn-sand inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold disabled:opacity-60">
              {state === "saving" ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <UserCheck className="h-4 w-4" aria-hidden="true" />}
              Сохранить
            </button>
            <button type="button" onClick={() => { setPicked(null); setQuery("") }} disabled={state === "saving"} className="ds-press lx-btn-ghost h-11 rounded-full px-5 text-sm">Другой ученик</button>
          </div>
        </>
      ) : (
        <>
          <label htmlFor="show-student" className="block text-sm text-ink">Сохранить ученику</label>
          <input
            id="show-student" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" aria-describedby="show-student-hint"
            className="h-11 w-full rounded-2xl border border-line bg-transparent px-4 text-base text-ink focus:outline-none focus:ring-2 focus:ring-ink-3"
          />
          <p id="show-student-hint" className="text-xs text-ink-2">
            {q.length >= 2 && found.length === 0 ? "Такого ученика нет в списке" : "Напишите первые буквы имени. Если это пробный урок, сохранять не нужно"}
          </p>
          {found.length > 0 && (
            <ul className="space-y-1">
              {found.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => setPicked(s)} className="ds-press min-h-11 w-full rounded-xl bg-neutral-soft px-4 py-2 text-start text-sm text-ink hover:bg-lx-cream/14">{s.name}</button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  )
}
