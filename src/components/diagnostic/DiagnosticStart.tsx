"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { startDiagnostic } from "@/server/actions/diagnostic"
import { toast } from "sonner"
import { getLevelLabel } from "@/lib/utils"
import { PlayCircle, Info, Loader2 } from "lucide-react"
import DiagnosticSession from "./DiagnosticSession"

interface DiagnosticStartProps {
  existingSessionId?: string
  currentLevel: string
}

export default function DiagnosticStart({ existingSessionId, currentLevel }: DiagnosticStartProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [sessionId, setSessionId] = useState<string | null>(existingSessionId ?? null)

  async function handleStart() {
    setLoading(true)
    const result = await startDiagnostic()
    if (result.success && result.data) {
      setSessionId(result.data.sessionId)
    } else {
      toast.error(result.error ?? "Не удалось начать диагностику")
      setLoading(false)
    }
  }

  if (sessionId) {
    return <DiagnosticSession sessionId={sessionId} />
  }

  return (
    <div className="space-y-6">
      {/* Current level info */}
      <div className="bg-muted/50 rounded-lg p-4 border border-border">
        <p className="text-sm text-muted-foreground">Ваш текущий уровень</p>
        <p className="text-lg font-semibold text-foreground mt-1">
          {getLevelLabel(currentLevel, "ru")}
        </p>
      </div>

      {/* How it works */}
      <div className="space-y-3">
        <h2 className="font-medium text-foreground flex items-center gap-2">
          <Info className="w-4 h-4 text-muted-foreground" />
          Как работает диагностика
        </h2>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li className="flex items-start gap-2">
            <span className="text-primary font-medium mt-0.5">1.</span>
            <span>Начинаем с базового уровня — 10 вопросов</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary font-medium mt-0.5">2.</span>
            <span>Если вы ответили правильно на 5 и более — переходим к следующему уровню</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary font-medium mt-0.5">3.</span>
            <span>Тест завершается, когда вы не справляетесь с уровнем или достигаете максимума</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary font-medium mt-0.5">4.</span>
            <span>По результатам ваш уровень обновляется автоматически</span>
          </li>
        </ul>
      </div>

      <Button size="lg" onClick={handleStart} disabled={loading} className="w-full">
        {loading ? (
          <Loader2 className="w-5 h-5 me-2 animate-spin" />
        ) : (
          <PlayCircle className="w-5 h-5 me-2" />
        )}
        Начать диагностику
      </Button>
    </div>
  )
}
