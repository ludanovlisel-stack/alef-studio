"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { deleteStudent } from "@/server/actions/students"
import { toast } from "sonner"
import { Trash2, Loader2, AlertTriangle } from "lucide-react"

export function DeleteStudentButton({ studentId, studentName }: { studentId: string; studentName: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [confirmText, setConfirmText] = useState("")

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteStudent(studentId)
      if (result.success) {
        toast.success("Ученик удалён")
        router.push("/teacher/students")
      } else {
        toast.error(result.error ?? "Ошибка удаления")
        setConfirmOpen(false)
      }
    })
  }

  if (!confirmOpen) {
    return (
      <button
        onClick={() => setConfirmOpen(true)}
        className="flex items-center gap-1.5 text-small font-medium px-3 py-1.5 rounded-chip border border-destructive/40 text-destructive hover:bg-destructive/10 transition-colors"
      >
        <Trash2 className="w-3.5 h-3.5" />
        Удалить навсегда
      </button>
    )
  }

  return (
    <div className="mt-3 p-4 border border-destructive/30 rounded-card bg-red-50 space-y-3">
      <div className="flex items-start gap-2 text-destructive">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <p className="text-small font-medium">
          Удаление необратимо. Все данные ученика будут уничтожены: уроки, задания, прогресс, аккаунт.
          После удаления можно заново зарегистрировать с тем же email.
        </p>
      </div>
      <p className="text-label text-muted-foreground">
        Введите <strong>УДАЛИТЬ</strong>, чтобы подтвердить:
      </p>
      <input
        type="text"
        value={confirmText}
        onChange={(e) => setConfirmText(e.target.value)}
        placeholder="УДАЛИТЬ"
        className="w-full px-3 py-1.5 text-small rounded-chip border bg-white focus:outline-none focus:ring-2 focus:ring-destructive/30"
      />
      <div className="flex gap-2">
        <button
          onClick={handleDelete}
          disabled={isPending || confirmText !== "УДАЛИТЬ"}
          className="flex items-center gap-1.5 px-3 py-1.5 text-small rounded-chip bg-destructive text-white hover:bg-destructive/90 disabled:opacity-50 transition-colors"
        >
          {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
          Удалить {studentName}
        </button>
        <button
          onClick={() => { setConfirmOpen(false); setConfirmText("") }}
          className="px-3 py-1.5 text-small rounded-chip border hover:bg-muted transition-colors"
        >
          Отмена
        </button>
      </div>
    </div>
  )
}
