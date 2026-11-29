"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { adjustStudentLevel } from "@/server/actions/diagnostic-teacher"
import { getLevelLabel } from "@/lib/utils"
import { Edit2, Check, X } from "lucide-react"
import { toast } from "sonner"

const LEVELS = ["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE", "YAEL"] as const

interface DiagnosticAdjustProps {
  diagSessionId: string
  studentId: string
  currentAdjusted: string
}

export function DiagnosticAdjust({
  diagSessionId,
  studentId,
  currentAdjusted,
}: DiagnosticAdjustProps) {
  const [editing, setEditing] = useState(false)
  const [selected, setSelected] = useState(currentAdjusted)
  const [note, setNote] = useState("")
  const [loading, setLoading] = useState(false)

  async function handleSave() {
    if (selected === currentAdjusted && !note) {
      setEditing(false)
      return
    }
    setLoading(true)
    const result = await adjustStudentLevel({
      diagSessionId,
      studentId,
      adjustedLevel: selected,
      note: note || undefined,
    })
    setLoading(false)
    if (result.success) {
      toast.success("Уровень обновлён")
      setEditing(false)
    } else {
      toast.error(result.error ?? "Ошибка")
    }
  }

  if (!editing) {
    return (
      <button
        onClick={() => setEditing(true)}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-violet-600 transition-colors"
      >
        <Edit2 className="h-3 w-3" />
        Скорректировать уровень
      </button>
    )
  }

  return (
    <div className="border border-violet-200 bg-violet-50 rounded-xl p-3 space-y-3">
      <p className="text-xs font-medium text-violet-800">Выберите уровень для ученика:</p>

      <div className="flex flex-wrap gap-1.5">
        {LEVELS.map((lvl) => (
          <button
            key={lvl}
            onClick={() => setSelected(lvl)}
            className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors ${
              selected === lvl
                ? "bg-violet-600 text-white"
                : "bg-white border border-violet-200 text-violet-700 hover:border-violet-400"
            }`}
          >
            {getLevelLabel(lvl, "ru")}
          </button>
        ))}
      </div>

      <input
        type="text"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Комментарий (необязательно)"
        className="w-full text-xs px-3 py-2 border border-violet-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-violet-400"
      />

      <div className="flex gap-2">
        <Button
          size="sm"
          onClick={handleSave}
          disabled={loading}
          className="bg-violet-600 hover:bg-violet-700 text-white rounded-lg h-7 text-xs px-3"
        >
          <Check className="h-3 w-3 mr-1" />
          Сохранить
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => { setEditing(false); setSelected(currentAdjusted); setNote("") }}
          disabled={loading}
          className="rounded-lg h-7 text-xs px-3"
        >
          <X className="h-3 w-3 mr-1" />
          Отмена
        </Button>
      </div>
    </div>
  )
}
