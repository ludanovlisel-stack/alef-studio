"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { archiveStudent } from "@/server/actions/students"
import { useRouter } from "next/navigation"
import { Archive } from "lucide-react"

export function ArchiveStudentButton({ studentId }: { studentId: string }) {
  const [confirm, setConfirm] = useState(false)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function handleArchive() {
    startTransition(async () => {
      const res = await archiveStudent(studentId)
      if (res.success) {
        toast.success("Ученик архивирован")
        router.push("/teacher/students")
      } else {
        toast.error(res.error ?? "Ошибка")
      }
    })
  }

  if (!confirm) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="text-destructive border-destructive/40 hover:bg-destructive/10"
        onClick={() => setConfirm(true)}
      >
        <Archive className="w-3.5 h-3.5 me-1.5" />
        Архивировать
      </Button>
    )
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-small text-muted-foreground">Уверены?</span>
      <Button
        variant="destructive"
        size="sm"
        disabled={isPending}
        onClick={handleArchive}
      >
        {isPending ? "..." : "Да, архивировать"}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setConfirm(false)}>
        Отмена
      </Button>
    </div>
  )
}
