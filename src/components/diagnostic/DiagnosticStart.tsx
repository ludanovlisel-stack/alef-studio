"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { startDiagnostic } from "@/server/actions/diagnostic"
import { toast } from "sonner"
import { HEBREW_LEVELS, getLevelLabel } from "@/lib/utils"
import { PlayCircle, Info, Loader2 } from "lucide-react"
import DiagnosticSession from "./DiagnosticSession"

/** What the person can already do before the test of each level makes sense */
const I_CAN: Record<(typeof HEBREW_LEVELS)[number], string> = {
  ZERO: "Начинаю с нуля или знаю несколько букв и слов",
  ALEF: "Читаю с огласовками, знаю простые слова",
  ALEF_PLUS: "Говорю простыми фразами в настоящем времени",
  BET: "Рассказываю о прошлом, читаю короткие тексты",
  GIMEL: "Говорю о прошлом и будущем, понимаю письма и заметки",
  DALET: "Читаю статьи, спокойно разговариваю на разные темы",
  HE: "Говорю свободно, читаю сложные тексты и книги",
}

interface DiagnosticStartProps {
  existingSessionId?: string
  currentLevel: string
}

export default function DiagnosticStart({ existingSessionId, currentLevel }: DiagnosticStartProps) {
  const [loading, setLoading] = useState(false)
  const [from, setFrom] = useState<(typeof HEBREW_LEVELS)[number]>("ZERO")
  const [sessionId, setSessionId] = useState<string | null>(existingSessionId ?? null)

  async function handleStart() {
    setLoading(true)
    const result = await startDiagnostic(from)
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
            <span>Начинаем с уровня, который вы выберете ниже</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary font-medium mt-0.5">2.</span>
            <span>Набрали 50 баллов из 100 — переходим на уровень выше. Не получилось — проверим уровень ниже</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary font-medium mt-0.5">3.</span>
            <span>Тест завершается, когда понятно, какой уровень вам подходит</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary font-medium mt-0.5">4.</span>
            <span>По результатам ваш уровень обновляется автоматически</span>
          </li>
        </ul>
      </div>

      <fieldset>
        <legend className="mb-3 font-medium text-foreground">Что вы уже умеете?</legend>
        <div className="space-y-2">
          {HEBREW_LEVELS.map((l) => (
            <label
              key={l}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-border px-4 py-2.5 transition-colors hover:bg-muted/50 has-[:checked]:border-lx-sand has-[:checked]:bg-lx-sand/12 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
            >
              <input type="radio" name="from-level" value={l} checked={from === l} onChange={() => setFrom(l)} className="h-5 w-5 shrink-0 accent-[#dfbd91]" />
              <span className="min-w-0 flex-1 text-sm text-foreground">{I_CAN[l]}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{getLevelLabel(l, "ru")}</span>
            </label>
          ))}
        </div>
      </fieldset>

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
