"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { deleteLessonForever } from "@/server/actions/lessons"

/** «Удалить навсегда»: asks first, then removes the lesson with its exercises, cards and students' results */
export default function DeleteLessonButton({ lessonId, title, compact = false, afterDelete }: {
  lessonId: string
  title: string
  /** Icon only (in the list of lessons) */
  compact?: boolean
  /** Where to go once deleted; stays on the page (and refreshes it) when not given */
  afterDelete?: string
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function handleDelete(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    const ok = window.confirm(
      `Удалить урок «${title}» навсегда?\n\nВместе с ним удалятся его упражнения, карточки и результаты учеников по этому уроку. Вернуть урок будет нельзя.`,
    )
    if (!ok) return
    setBusy(true)
    const result = await deleteLessonForever(lessonId)
    if (result.success) {
      toast.success("Урок удалён")
      if (afterDelete) router.push(afterDelete)
      else router.refresh()
    } else {
      toast.error(result.error ?? "Не удалось удалить урок")
      setBusy(false)
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={handleDelete}
      disabled={busy}
      aria-label="Удалить урок навсегда"
      title="Удалить навсегда"
      className="text-red-600 hover:bg-red-50 hover:text-red-700 shrink-0"
    >
      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
      {!compact && <span className="hidden sm:inline sm:ms-1.5">Удалить навсегда</span>}
    </Button>
  )
}
