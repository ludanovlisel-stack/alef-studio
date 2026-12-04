"use client"

import Link from "next/link"
import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { deleteExercise } from "@/server/actions/exercises"
import { setPracticeAuto, setPracticeTaskActive } from "@/server/actions/practice"
import { setReadingTextActive } from "@/server/actions/reading"

export function PracticeAutoToggle({ section, enabled }: { section: string; enabled: boolean }) {
  const [pending, start] = useTransition()
  const router = useRouter()

  function toggle() {
    start(async () => {
      const res = await setPracticeAuto(section, !enabled)
      if (!res.success) toast.error(res.error ?? "Не удалось сохранить")
      else router.refresh()
    })
  }

  return (
    <label className="flex cursor-pointer items-center gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        onClick={toggle}
        disabled={pending}
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60",
          enabled ? "bg-ink" : "bg-ink-3/40",
        )}
      >
        <span className={cn(
          "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[inset-inline-start]",
          enabled ? "start-[22px]" : "start-0.5",
        )} />
      </button>
      <span className="text-sm font-medium text-ink">
        Автоматические задания {enabled ? "включены" : "выключены"}
      </span>
    </label>
  )
}

export function PracticeTaskActions({ id, isActive }: { id: string; isActive: boolean }) {
  const [pending, start] = useTransition()
  const router = useRouter()

  function toggleActive() {
    start(async () => {
      const res = await setPracticeTaskActive(id, !isActive)
      if (!res.success) toast.error(res.error ?? "Не удалось сохранить")
      else router.refresh()
    })
  }

  function remove() {
    if (!confirm("Удалить задание? Его нельзя будет восстановить. Чтобы временно убрать задание у учеников, лучше скройте его.")) return
    start(async () => {
      const res = await deleteExercise(id)
      if (!res.success) toast.error(res.error ?? "Не удалось удалить")
      else { toast.success("Задание удалено"); router.refresh() }
    })
  }

  const btn = "ds-press inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-2 hover:bg-neutral-soft hover:text-ink disabled:opacity-50"
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" onClick={toggleActive} disabled={pending} className={btn}
        title={isActive ? "Скрыть от учеников" : "Показывать ученикам"} aria-label={isActive ? "Скрыть от учеников" : "Показывать ученикам"}>
        {isActive ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      </button>
      <Link href={`/teacher/exercises/${id}`} className={btn} title="Редактировать" aria-label="Редактировать">
        <Pencil className="h-4 w-4" />
      </Link>
      <button type="button" onClick={remove} disabled={pending} className={cn(btn, "hover:text-rose-700")} title="Удалить" aria-label="Удалить">
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  )
}

export function ReadingTextActions({ id, isActive }: { id: string; isActive: boolean }) {
  const [pending, start] = useTransition()
  const router = useRouter()

  function toggleActive() {
    start(async () => {
      const res = await setReadingTextActive(id, !isActive)
      if (!res.success) toast.error(res.error ?? "Не удалось сохранить")
      else router.refresh()
    })
  }

  const btn = "ds-press inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-2 hover:bg-neutral-soft hover:text-ink disabled:opacity-50"
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" onClick={toggleActive} disabled={pending} className={btn}
        title={isActive ? "Скрыть от учеников" : "Показывать ученикам"} aria-label={isActive ? "Скрыть от учеников" : "Показывать ученикам"}>
        {isActive ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      </button>
      <Link href={`/teacher/practice/reading/${id}`} className={btn} title="Редактировать" aria-label="Редактировать">
        <Pencil className="h-4 w-4" />
      </Link>
    </div>
  )
}
