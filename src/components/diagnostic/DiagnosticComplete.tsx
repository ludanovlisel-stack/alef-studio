"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { CheckCircle2, Trophy, RotateCcw, Loader2 } from "lucide-react"
import { getLevelLabel } from "@/lib/utils"
import { startDiagnostic } from "@/server/actions/diagnostic"
import { toast } from "sonner"
import DiagnosticSession from "./DiagnosticSession"

interface AttemptSummary {
  level: string
  score: number
  total: number
  passed: boolean
}

interface DiagnosticCompleteProps {
  finalLevel: string
  levelLabel: string
  attempts: AttemptSummary[]
}

export default function DiagnosticComplete({
  finalLevel,
  levelLabel,
  attempts,
}: DiagnosticCompleteProps) {
  const router = useRouter()
  const [retaking, setRetaking] = useState(false)
  const [newSessionId, setNewSessionId] = useState<string | null>(null)

  async function handleRetake() {
    setRetaking(true)
    const result = await startDiagnostic()
    if (result.success && result.data) {
      setNewSessionId(result.data.sessionId)
    } else {
      toast.error(result.error ?? "Не удалось начать диагностику")
      setRetaking(false)
    }
  }

  if (newSessionId) {
    return <DiagnosticSession sessionId={newSessionId} />
  }

  return (
    <div className="space-y-6">
      {/* Result card */}
      <div className="bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20 rounded-xl p-6 text-center">
        <div className="w-16 h-16 rounded-full bg-primary/15 flex items-center justify-center mx-auto mb-4">
          <Trophy className="w-8 h-8 text-primary" />
        </div>
        <h2 className="text-xl font-bold text-foreground mb-1">Диагностика пройдена!</h2>
        <p className="text-muted-foreground text-sm mb-4">Ваш уровень иврита определён</p>
        <div className="text-3xl font-bold text-primary">{levelLabel}</div>
      </div>

      {/* Attempts breakdown */}
      {attempts.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-foreground mb-3">Результаты по уровням</h3>
          <div className="space-y-2">
            {attempts.map((attempt, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between px-4 py-3 bg-muted/40 rounded-lg border border-border"
              >
                <div className="flex items-center gap-2">
                  {attempt.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                  ) : (
                    <div className="w-4 h-4 rounded-full border-2 border-muted-foreground" />
                  )}
                  <span className="text-sm font-medium">
                    {getLevelLabel(attempt.level, "ru")}
                  </span>
                </div>
                <span className="text-sm text-muted-foreground">
                  {attempt.score} / {attempt.total}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <Button onClick={() => router.push("/student")} className="flex-1">
          На главную
        </Button>
        <Button
          variant="outline"
          onClick={handleRetake}
          disabled={retaking}
          className="flex items-center gap-2"
        >
          {retaking ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RotateCcw className="w-4 h-4" />
          )}
          Пройти снова
        </Button>
      </div>
    </div>
  )
}
