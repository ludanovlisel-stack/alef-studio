"use client"

import { useEffect, useId, useRef, useState } from "react"
import { BookmarkPlus, Loader2, X } from "lucide-react"
import { toast } from "sonner"
import { Field, fieldHintId } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { OWN_HE_MAX, OWN_RU_MAX, hasHebrew, plainHe, type OwnWord, type WordDraft } from "@/lib/own-words"
import { keepLessonWord, saveOwnWord, suggestTranslation } from "@/server/actions/own-words"

export interface LessonCard {
  id: string
  wordHe: string
  wordHeVowels: string | null
  translationRu: string
}

interface Props {
  /** The word to start with; an empty one when the student types it in */
  draft: WordDraft
  lessonId?: string
  /** The cards of this lesson: a word among them is put up for review instead of being made a second time */
  lessonCards?: LessonCard[]
  onClose: () => void
  onSaved: (result: { word: OwnWord } | { lessonCardId: string }) => void
}

/** «Добавить в карточки»: the word, its translation, save. Mounted while it is open */
export function AddWordDialog({ draft, lessonId, lessonCards = [], onClose, onSaved }: Props) {
  const id = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const heRef = useRef<HTMLInputElement>(null)
  const ruRef = useRef<HTMLInputElement>(null)
  const cardOf = (word: string) =>
    lessonCards.find((c) => plainHe(c.wordHe) === plainHe(word) || (!!c.wordHeVowels && plainHe(c.wordHeVowels) === plainHe(word)))

  const [he, setHe] = useState(draft.he)
  const [ru, setRu] = useState(draft.ru || (draft.he && cardOf(draft.he)?.translationRu) || "")
  const [suggested, setSuggested] = useState(!!ru)
  const [errors, setErrors] = useState<{ he?: string; ru?: string; form?: string }>({})
  const [saving, setSaving] = useState(false)
  const ruTouched = useRef(!!ru)

  // The studio's own cards may know the word; what the student has typed is never replaced
  async function lookUp(word: string) {
    if (ruTouched.current || !hasHebrew(word)) return
    const known = cardOf(word)?.translationRu ?? (await suggestTranslation(word).catch(() => null))
    if (known && !ruTouched.current) {
      setRu(known)
      setSuggested(true)
    }
  }

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    ;(draft.he ? ruRef : heRef).current?.focus()
    if (draft.he) void lookUp(draft.he)
    // Once, when the window opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return
    const word = he.trim()
    const translation = ru.trim()
    const bad = {
      he: hasHebrew(word) ? undefined : "Напишите слово на иврите",
      ru: translation ? undefined : "Напишите перевод",
    }
    setErrors(bad)
    if (bad.he) return heRef.current?.focus()
    if (bad.ru) return ruRef.current?.focus()

    setSaving(true)
    try {
      const card = cardOf(word)
      if (card && card.translationRu.trim() === translation) {
        const res = await keepLessonWord(card.id)
        if (!res.success) return setErrors({ form: res.error })
        toast.success("Слово ждёт вас в карточках")
        onSaved({ lessonCardId: card.id })
      } else {
        const sameWord = plainHe(word) === plainHe(draft.he)
        const res = await saveOwnWord({
          he: word, ru: translation, lessonId,
          exampleHe: sameWord ? draft.exampleHe : undefined,
          exampleRu: sameWord ? draft.exampleRu : undefined,
        })
        if (!res.success) return setErrors({ form: res.error })
        toast.success(res.already ? "Это слово уже есть в ваших карточках" : "Слово сохранено в карточки")
        onSaved({ word: res.word })
      }
      // Closing (not just unmounting) gives the focus back to where it was
      dialogRef.current?.close()
    } catch {
      setErrors({ form: "Не получилось сохранить. Проверьте интернет и попробуйте ещё раз" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      onClose={onClose}
      onClick={(e) => { if (e.target === dialogRef.current) dialogRef.current?.close() }}
      className="lx-glass m-auto mt-[12dvh] max-h-[80dvh] w-[min(440px,calc(100vw-2rem))] overflow-y-auto !bg-[rgb(var(--lx-tint-deep,6_40_44)/0.98)] p-0 text-lx-text backdrop:bg-[rgba(2,16,19,0.6)] sm:mt-auto"
    >
      <form onSubmit={save} noValidate className="grid gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 id={`${id}-title`} className="flex min-h-11 items-center gap-2 text-title text-lx-text">
            <BookmarkPlus className="h-5 w-5 text-lx-sand" strokeWidth={1.5} aria-hidden="true" /> Слово в карточки
          </h2>
          <button type="button" onClick={() => dialogRef.current?.close()} aria-label="Закрыть" className="ds-press lx-btn-ghost flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
            <X className="h-4 w-4" />
          </button>
        </div>

        <Field label="На иврите" htmlFor={`${id}-he`} error={errors.he}>
          <Input
            ref={heRef} id={`${id}-he`} dir="rtl" lang="he" autoComplete="off" value={he} maxLength={OWN_HE_MAX}
            onChange={(e) => setHe(e.target.value)} onBlur={() => void lookUp(he.trim())}
            aria-invalid={!!errors.he} aria-describedby={fieldHintId(`${id}-he`)}
            className="hebrew-text h-14 !text-[24px]"
          />
        </Field>

        <Field label="Перевод" htmlFor={`${id}-ru`} error={errors.ru} hint={suggested ? "Перевод из урока. Его можно исправить" : "Напишите перевод своими словами"}>
          <Input
            ref={ruRef} id={`${id}-ru`} autoComplete="off" value={ru} maxLength={OWN_RU_MAX}
            onChange={(e) => { ruTouched.current = true; setSuggested(false); setRu(e.target.value) }}
            aria-invalid={!!errors.ru} aria-describedby={fieldHintId(`${id}-ru`)}
          />
        </Field>

        {draft.exampleHe && (
          <div className="rounded-card border border-lx-cream/14 bg-lx-deep/45 px-4 py-3">
            <p className="text-label text-lx-muted">Пример из урока</p>
            <p className="hebrew-text text-[19px] leading-loose text-lx-text" dir="rtl">{draft.exampleHe}</p>
            {draft.exampleRu && <p className="text-small text-lx-cream/85">{draft.exampleRu}</p>}
          </div>
        )}

        {errors.form && <p role="alert" className="text-small text-danger">{errors.form}</p>}

        <button type="submit" disabled={saving} className="ds-press lx-btn-sand inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-body font-semibold disabled:opacity-60">
          {saving && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {saving ? "Сохраняю…" : "Сохранить"}
        </button>
      </form>
    </dialog>
  )
}
