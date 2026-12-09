"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { unarchiveStudent } from "@/server/actions/students"
import { toast } from "sonner"
import { ArchiveRestore, Loader2 } from "lucide-react"

export function UnarchiveStudentButton({ studentId }: { studentId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  function handleUnarchive() {
    startTransition(async () => {
      const result = await unarchiveStudent(studentId)
      if (result.success) {
        toast.success("Ученик восстановлен")
        router.refresh()
      } else {
        toast.error(result.error ?? "Ошибка")
      }
    })
  }

  return (
    <button
      onClick={handleUnarchive}
      disabled={isPending}
      className="flex items-center gap-1.5 text-small font-semibold py-2 border border-violet-300 text-violet-700 bg-violet-50 rounded-card hover:bg-violet-100 transition-colors justify-center disabled:opacity-50"
    >
      {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArchiveRestore className="h-4 w-4" />}
      Восстановить
    </button>
  )
}
