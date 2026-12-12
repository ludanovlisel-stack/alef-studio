"use client"

import { useState, useTransition } from "react"
import { updateFlashcard, deleteFlashcard } from "@/server/actions/flashcards"
import { toast } from "sonner"
import { Pencil, Trash2, X, Check, CreditCard, Plus } from "lucide-react"
import Link from "next/link"

interface Flashcard {
  id: string
  wordHe: string
  wordHeVowels: string | null
  translationRu: string
  partOfSpeech: string | null
  exampleHe: string | null
  exampleRu: string | null
}

interface Props {
  lessonId: string
  initialFlashcards: Flashcard[]
}

export default function LessonFlashcardsList({ lessonId, initialFlashcards }: Props) {
  const [cards, setCards] = useState(initialFlashcards)
  const [editing, setEditing] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const [editForm, setEditForm] = useState<Omit<Flashcard, "id">>({
    wordHe: "",
    wordHeVowels: null,
    translationRu: "",
    partOfSpeech: null,
    exampleHe: null,
    exampleRu: null,
  })

  function startEdit(card: Flashcard) {
    setEditing(card.id)
    setEditForm({
      wordHe: card.wordHe,
      wordHeVowels: card.wordHeVowels,
      translationRu: card.translationRu,
      partOfSpeech: card.partOfSpeech,
      exampleHe: card.exampleHe,
      exampleRu: card.exampleRu,
    })
  }

  function handleSave(id: string) {
    if (!editForm.wordHe.trim() || !editForm.translationRu.trim()) {
      toast.error("Слово и перевод обязательны")
      return
    }
    startTransition(async () => {
      const result = await updateFlashcard(id, {
        wordHe: editForm.wordHe,
        wordHeVowels: editForm.wordHeVowels ?? undefined,
        translationRu: editForm.translationRu,
        partOfSpeech: editForm.partOfSpeech ?? undefined,
        exampleHe: editForm.exampleHe ?? undefined,
        exampleRu: editForm.exampleRu ?? undefined,
      })
      if (result.success) {
        setCards((prev) =>
          prev.map((c) =>
            c.id === id
              ? { ...c, ...editForm }
              : c
          )
        )
        setEditing(null)
        toast.success("Карточка сохранена")
      } else {
        toast.error(result.error ?? "Ошибка сохранения")
      }
    })
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const result = await deleteFlashcard(id)
      if (result.success) {
        setCards((prev) => prev.filter((c) => c.id !== id))
        toast.success("Карточка удалена")
      } else {
        toast.error(result.error ?? "Ошибка удаления")
      }
      setConfirmDelete(null)
    })
  }

  return (
    <div className="bg-card border rounded-card overflow-hidden mt-6">
      <div className="px-5 py-4 border-b flex items-center justify-between">
        <div>
          <h2 className="text-small font-semibold text-foreground">Карточки для запоминания</h2>
          <p className="text-label text-muted-foreground mt-0.5">
            {cards.length > 0 ? `${cards.length} карточек` : "Карточек нет"}
          </p>
        </div>
        <Link
          href={`/teacher/ai?lessonId=${lessonId}`}
          className="inline-flex items-center gap-1.5 text-small px-3 py-1.5 bg-primary text-primary-foreground rounded-chip hover:bg-primary/90 transition-colors font-medium"
        >
          <Plus className="w-4 h-4" />
          Добавить через ИИ
        </Link>
      </div>

      {cards.length === 0 ? (
        <div className="py-10 text-center">
          <CreditCard className="w-10 h-10 mx-auto mb-3 text-muted-foreground opacity-30" />
          <p className="text-small text-muted-foreground">Нет карточек — создайте через ИИ-помощник</p>
          <Link
            href={`/teacher/ai?lessonId=${lessonId}`}
            className="inline-flex items-center gap-1 text-small text-primary hover:underline mt-2"
          >
            <Plus className="w-3.5 h-3.5" /> Создать карточки
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {cards.map((card) =>
            editing === card.id ? (
              <div key={card.id} className="px-5 py-4 bg-muted/20">
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <div>
                    <label className="text-label font-medium text-muted-foreground block mb-1">
                      Слово (иврит) *
                    </label>
                    <input aria-label="Слово (иврит)"
                      dir="rtl"
                      value={editForm.wordHe}
                      onChange={(e) => setEditForm((f) => ({ ...f, wordHe: e.target.value }))}
                      className="w-full text-base hebrew-text px-3 py-1.5 border rounded-lg bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                  <div>
                    <label className="text-label font-medium text-muted-foreground block mb-1">
                      Перевод (рус) *
                    </label>
                    <input aria-label="Перевод (рус)"
                      value={editForm.translationRu}
                      onChange={(e) => setEditForm((f) => ({ ...f, translationRu: e.target.value }))}
                      className="w-full text-small px-3 py-1.5 border rounded-chip bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                  <div>
                    <label className="text-label font-medium text-muted-foreground block mb-1">
                      С огласовками (опц.)
                    </label>
                    <input aria-label="С огласовками"
                      dir="rtl"
                      value={editForm.wordHeVowels ?? ""}
                      onChange={(e) => setEditForm((f) => ({ ...f, wordHeVowels: e.target.value || null }))}
                      className="w-full text-base hebrew-text px-3 py-1.5 border rounded-lg bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                  <div>
                    <label className="text-label font-medium text-muted-foreground block mb-1">
                      Часть речи (опц.)
                    </label>
                    <input
                      value={editForm.partOfSpeech ?? ""}
                      onChange={(e) => setEditForm((f) => ({ ...f, partOfSpeech: e.target.value || null }))}
                      placeholder="сущ., гл., прил. …"
                      className="w-full text-small px-3 py-1.5 border rounded-chip bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                  <div>
                    <label className="text-label font-medium text-muted-foreground block mb-1">
                      Пример на иврите (опц.)
                    </label>
                    <input aria-label="Пример на иврите"
                      dir="rtl"
                      value={editForm.exampleHe ?? ""}
                      onChange={(e) => setEditForm((f) => ({ ...f, exampleHe: e.target.value || null }))}
                      className="w-full text-sm hebrew-text px-3 py-1.5 border rounded-lg bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                  <div>
                    <label className="text-label font-medium text-muted-foreground block mb-1">
                      Перевод примера (опц.)
                    </label>
                    <input aria-label="Перевод примера"
                      value={editForm.exampleRu ?? ""}
                      onChange={(e) => setEditForm((f) => ({ ...f, exampleRu: e.target.value || null }))}
                      className="w-full text-small px-3 py-1.5 border rounded-chip bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleSave(card.id)}
                    disabled={isPending}
                    className="inline-flex items-center gap-1.5 text-label px-3 py-1.5 bg-primary text-primary-foreground rounded-chip hover:bg-primary/90 transition-colors font-medium disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Сохранить
                  </button>
                  <button
                    onClick={() => setEditing(null)}
                    className="inline-flex items-center gap-1.5 text-label px-3 py-1.5 border rounded-chip hover:bg-muted transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    Отмена
                  </button>
                </div>
              </div>
            ) : (
              <div key={card.id} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/20 group">
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-base font-medium hebrew-text" dir="rtl">
                      {card.wordHe}
                    </span>
                    <span className="text-small text-muted-foreground">— {card.translationRu}</span>
                    {card.partOfSpeech && (
                      <span className="text-label text-muted-foreground italic">{card.partOfSpeech}</span>
                    )}
                  </div>
                  {card.exampleHe && (
                    <p className="text-label text-muted-foreground mt-0.5 truncate">
                      <span className="hebrew-text" dir="rtl">{card.exampleHe}</span>
                      {card.exampleRu && <span> · {card.exampleRu}</span>}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  <button aria-label="Изменить карточку"
                    onClick={() => startEdit(card)}
                    className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {confirmDelete === card.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleDelete(card.id)}
                        disabled={isPending}
                        className="text-label px-2 py-1 bg-destructive text-destructive-foreground rounded hover:bg-destructive/90 transition-colors"
                      >
                        Удалить
                      </button>
                      <button
                        onClick={() => setConfirmDelete(null)}
                        className="text-label px-2 py-1 rounded border hover:bg-muted transition-colors"
                      >
                        Отмена
                      </button>
                    </div>
                  ) : (
                    <button aria-label="Удалить карточку"
                      onClick={() => setConfirmDelete(card.id)}
                      className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )
          )}
        </div>
      )}
    </div>
  )
}
