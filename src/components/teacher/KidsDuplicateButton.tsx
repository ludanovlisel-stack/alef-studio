"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { Copy, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { duplicateKidsLesson } from "@/server/actions/kids"
import { duplicateMission } from "@/server/actions/missions"

/** Makes a hidden copy of a kids lesson or a mission and opens it for editing */
export function KidsDuplicateButton({ id, what, className }: { id: string; what: "lesson" | "mission"; className?: string }) {
  const [pending, start] = useTransition()
  const router = useRouter()
  function copy() {
    start(async () => {
      const res = what === "mission" ? await duplicateMission(id) : await duplicateKidsLesson(id)
      if (!res.success) { toast.error(res.error ?? "Не удалось сделать копию"); return }
      toast.success(
        what === "mission"
          ? "Копия миссии готова. Поменяйте, что нужно, и сохраните. Ученики её не видят, пока не поставите галочку «Показывать ученикам»."
          : "Копия урока готова. Поменяйте, что нужно, и сохраните. Дети её не видят, пока не поставите галочку «Показывать детям».",
        { duration: 8000 },
      )
      router.push(what === "mission" ? `/teacher/kids/missions/${res.data.id}` : `/teacher/kids/${res.data.id}`)
      router.refresh()
    })
  }
  return (
    <button
      type="button"
      onClick={copy}
      disabled={pending}
      title={what === "mission" ? "Сделать копию и поменять в ней слова — получится новая миссия" : "Сделать копию и поменять в ней слова — получится новый урок"}
      className={cn("ds-press inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-ink-2 hover:bg-neutral-soft hover:text-ink disabled:opacity-50", className)}
    >
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5" />} Копия
    </button>
  )
}
