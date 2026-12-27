"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Bookmark, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import type { OwnWord } from "@/lib/own-words"
import { removeOwnWord } from "@/server/actions/own-words"
import { AddWordDialog } from "./AddWordDialog"

/** «Мои слова» in the dictionary: what the student saved from the lessons or typed in */
export function OwnWordsPanel({ words }: { words: (OwnWord & { when: string })[] }) {
  const router = useRouter()
  const [adding, setAdding] = useState(false)
  const [asking, setAsking] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function remove(word: OwnWord) {
    setBusy(true)
    const res = await removeOwnWord(word.id).catch(() => ({ success: false, error: undefined }))
    setBusy(false)
    if (!res.success) return void toast.error(res.error ?? "Не получилось удалить")
    setAsking(null)
    toast.success("Слово удалено")
    router.refresh()
  }

  return (
    <section className="mt-8" aria-labelledby="own-words-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="own-words-title" className="flex items-center gap-2 text-title text-lx-text">
          <Bookmark className="h-5 w-5 text-lx-sand" strokeWidth={1.5} aria-hidden="true" /> Мои слова{words.length > 0 && ` (${words.length})`}
        </h2>
        <button type="button" onClick={() => setAdding(true)} className="ds-press lx-btn-ghost inline-flex h-11 items-center gap-2 rounded-full px-5 text-small font-medium">
          <Plus className="h-4 w-4" aria-hidden="true" /> Добавить слово
        </button>
      </div>
      {words.length === 0 ? (
        <p className="text-small text-lx-muted">Откройте урок и нажмите на любое слово на иврите: оно появится здесь.</p>
      ) : (
        <ul className="space-y-2">
          {words.map((w) => (
            <li key={w.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card border border-lx-cream/10 bg-[rgb(var(--lx-tint,8_52_55)/0.7)] py-1.5 pe-1.5 ps-4">
              {/* On a phone the translation goes under the word, so a long phrase keeps its width */}
              <span className="flex min-w-[120px] flex-1 flex-col sm:flex-row sm:items-center sm:gap-4">
                <span className="break-words text-start sm:w-2/5"><bdi dir="rtl" className="hebrew-text text-xl text-lx-text">{w.he}</bdi></span>
                <span className="min-w-0 flex-1 break-words text-small text-foreground">{w.ru}</span>
              </span>
              {asking === w.id ? (
                <span className="flex gap-1">
                  <button type="button" disabled={busy} onClick={() => remove(w)} className="ds-press h-11 rounded-full border border-danger/60 px-4 text-small font-medium text-danger disabled:opacity-60">Удалить</button>
                  <button type="button" disabled={busy} onClick={() => setAsking(null)} className="ds-press lx-btn-ghost h-11 rounded-full px-4 text-small font-medium">Оставить</button>
                </span>
              ) : (
                <>
                  <span className="text-label text-lx-muted">{w.when}</span>
                  <button type="button" onClick={() => setAsking(w.id)} aria-label={`Удалить слово «${w.ru}»`} className="ds-press flex h-11 w-11 items-center justify-center rounded-full text-lx-muted hover:bg-lx-cream/8 hover:text-lx-cream">
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {adding && <AddWordDialog draft={{ he: "", ru: "" }} onClose={() => setAdding(false)} onSaved={() => router.refresh()} />}
    </section>
  )
}
