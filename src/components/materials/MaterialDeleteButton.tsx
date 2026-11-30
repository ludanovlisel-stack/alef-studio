"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { deleteMaterial } from "@/server/actions/materials"
import { toast } from "sonner"
import { Trash2, Loader2 } from "lucide-react"

interface Props {
  materialId: string
  materialTitle: string
}

export function MaterialDeleteButton({ materialId, materialTitle }: Props) {
  const router = useRouter()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  function handleDelete() {
    startTransition(async () => {
      try {
        await deleteMaterial(materialId)
        toast.success("Материал удалён")
        router.refresh()
      } catch {
        toast.error("Ошибка при удалении")
      }
    })
  }

  if (confirmOpen) {
    return (
      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.preventDefault()}>
        <button
          onClick={handleDelete}
          disabled={isPending}
          className="flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg bg-red-500 text-white hover:bg-red-600 disabled:opacity-50 transition-colors"
        >
          {isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
          Удалить
        </button>
        <button
          onClick={() => setConfirmOpen(false)}
          className="text-xs px-2 py-1 rounded-lg border hover:bg-muted transition-colors"
        >
          Отмена
        </button>
      </div>
    )
  }

  return (
    <button
      onClick={(e) => { e.preventDefault(); setConfirmOpen(true) }}
      title={`Удалить «${materialTitle}»`}
      className="shrink-0 p-1.5 rounded-lg text-muted-foreground/40 hover:text-red-500 hover:bg-red-50 transition-colors"
    >
      <Trash2 className="w-4 h-4" />
    </button>
  )
}
