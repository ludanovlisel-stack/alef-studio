"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { getLevelLabel } from "@/lib/utils"
import { toast } from "sonner"
import { adjustStudentLevel } from "@/server/actions/diagnostic-teacher"
import { ChevronDown, Save } from "lucide-react"

const LEVELS = ["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE"]

interface Props {
  diagSessionId: string
  studentId: string
  currentLevel: string
  diagFinalLevel: string
  currentAdjusted: string | null
  currentNote: string
}

export function AdjustLevelForm({
  diagSessionId,
  studentId,
  currentLevel,
  diagFinalLevel,
  currentAdjusted,
  currentNote,
}: Props) {
  const [level, setLevel] = useState(currentAdjusted ?? diagFinalLevel)
  const [note, setNote] = useState(currentNote)
  const [isPending, startTransition] = useTransition()

  function handleSave() {
    startTransition(async () => {
      const res = await adjustStudentLevel({ diagSessionId, studentId, adjustedLevel: level, note })
      if (res.success) {
        toast.success("Уровень скорректирован")
      } else {
        toast.error(res.error ?? "Ошибка")
      }
    })
  }

  const changed = level !== (currentAdjusted ?? diagFinalLevel) || note !== currentNote

  return (
    <div className="space-y-3">
      <p className="text-label text-muted-foreground">
        Диагностика определила: <span className="font-medium text-foreground">{getLevelLabel(diagFinalLevel, "ru")}</span>
        {currentLevel !== diagFinalLevel && (
          <> · Текущий уровень: <span className="font-medium text-foreground">{getLevelLabel(currentLevel, "ru")}</span></>
        )}
      </p>

      <div className="relative">
        <select
          aria-label="Уровень ученика"
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          className="w-full h-10 ps-3 pe-9 bg-background border border-input rounded-chip text-small appearance-none focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {LEVELS.map((l) => (
            <option key={l} value={l}>{getLevelLabel(l, "ru")}</option>
          ))}
        </select>
        <ChevronDown className="absolute end-3 top-3 w-4 h-4 text-muted-foreground pointer-events-none" />
      </div>

      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Комментарий (необязательно)..."
        rows={2}
        className="w-full px-3 py-2 bg-background border border-input rounded-chip text-small resize-none focus:outline-none focus:ring-2 focus:ring-ring"
      />

      <Button
        onClick={handleSave}
        disabled={isPending || !changed}
        size="sm"
        className="gap-1.5"
      >
        <Save className="w-3.5 h-3.5" />
        {isPending ? "Сохранение..." : "Применить уровень"}
      </Button>
    </div>
  )
}
