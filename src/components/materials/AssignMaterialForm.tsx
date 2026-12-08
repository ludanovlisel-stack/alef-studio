"use client"

import { useState, useTransition } from "react"
import { assignMaterial, unassignMaterial } from "@/server/actions/materials"
import { toast } from "sonner"
import { Check, UserPlus, X } from "lucide-react"

interface Student {
  id: string
  name: string
  assigned: boolean
}

export function AssignMaterialForm({
  materialId,
  students,
}: {
  materialId: string
  students: Student[]
}) {
  const [list, setList] = useState(students)
  const [pending, startTransition] = useTransition()

  function toggle(student: Student) {
    startTransition(async () => {
      try {
        if (student.assigned) {
          await unassignMaterial(materialId, student.id)
          setList((prev) => prev.map((s) => s.id === student.id ? { ...s, assigned: false } : s))
          toast.success(`Убрано у ${student.name}`)
        } else {
          await assignMaterial(materialId, student.id)
          setList((prev) => prev.map((s) => s.id === student.id ? { ...s, assigned: true } : s))
          toast.success(`Назначено ${student.name}`)
        }
      } catch {
        toast.error("Ошибка")
      }
    })
  }

  if (list.length === 0) {
    return <p className="text-sm text-muted-foreground">Нет учеников</p>
  }

  return (
    <div className="space-y-2">
      {list.map((student) => (
        <button
          key={student.id}
          onClick={() => toggle(student)}
          disabled={pending}
          className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg border text-sm transition-colors text-start ${
            student.assigned
              ? "border-green-300 bg-green-50 dark:bg-green-950/20 dark:border-green-800"
              : "border-border hover:border-primary/40 hover:bg-muted/30"
          }`}
        >
          <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
            student.assigned ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"
          }`}>
            {student.assigned ? <Check className="w-3.5 h-3.5" /> : <UserPlus className="w-3 h-3" />}
          </div>
          <span className="flex-1 font-medium">{student.name}</span>
          {student.assigned && (
            <X className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          )}
        </button>
      ))}
    </div>
  )
}
