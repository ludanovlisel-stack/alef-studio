"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { getLevelLabel } from "@/lib/utils"
import { toast } from "sonner"
import { updateStudentLevel } from "@/server/actions/students"
import { ChevronDown, Save } from "lucide-react"

const LEVELS = ["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE"]

interface Props {
  studentId: string
  currentLevel: string
}

export function StudentLevelForm({ studentId, currentLevel }: Props) {
  const [level, setLevel] = useState(currentLevel)
  const [isPending, startTransition] = useTransition()

  function handleSave() {
    startTransition(async () => {
      const res = await updateStudentLevel(studentId, level)
      if (res.success) {
        toast.success("Уровень изменён")
      } else {
        toast.error(res.error ?? "Ошибка")
      }
    })
  }

  return (
    <div className="flex items-center gap-2">
      <div className="relative flex-1">
        <select
          aria-label="Уровень ученика"
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          className="w-full h-9 ps-3 pe-9 bg-background border border-input rounded-chip text-small appearance-none focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {LEVELS.map((l) => (
            <option key={l} value={l}>{getLevelLabel(l, "ru")}</option>
          ))}
        </select>
        <ChevronDown className="absolute end-3 top-2.5 w-4 h-4 text-muted-foreground pointer-events-none" />
      </div>
      <Button
        onClick={handleSave}
        disabled={isPending || level === currentLevel}
        size="sm"
        className="gap-1.5 shrink-0"
      >
        <Save className="w-3.5 h-3.5" />
        {isPending ? "..." : "Сохранить"}
      </Button>
    </div>
  )
}
