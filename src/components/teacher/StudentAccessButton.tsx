"use client"

import { useState } from "react"
import { generateStudentAccessToken } from "@/server/actions/students"
import { Button } from "@/components/ui/button"
import { Key, Copy, Check, ExternalLink, RefreshCw } from "lucide-react"
import { toast } from "sonner"

interface StudentAccessButtonProps {
  studentId: string
  studentEmail: string
}

export function StudentAccessButton({ studentId, studentEmail }: StudentAccessButtonProps) {
  const [link, setLink] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)

  async function handleGenerate() {
    setLoading(true)
    setLink(null)
    const result = await generateStudentAccessToken(studentId)
    setLoading(false)
    if (!result) {
      toast.error("Не удалось создать ссылку")
      return
    }
    const url = `${window.location.origin}/student-access?token=${result.token}`
    setLink(url)
  }

  async function handleCopy() {
    if (!link) return
    await navigator.clipboard.writeText(link)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
    toast.success("Ссылка скопирована")
  }

  return (
    <div className="space-y-3">
      <div className="text-small">
        <span className="text-muted-foreground">Email ученика: </span>
        <span className="font-medium">{studentEmail}</span>
      </div>

      {!link ? (
        <Button
          size="sm"
          variant="outline"
          onClick={handleGenerate}
          disabled={loading}
          className="rounded-card border-violet-200 text-violet-700 hover:bg-violet-50"
        >
          <Key className="h-4 w-4 me-2" />
          {loading ? "Генерирую…" : "Создать ссылку для входа"}
        </Button>
      ) : (
        <div className="bg-violet-50 border border-violet-200 rounded-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-label font-medium text-violet-800">Ссылка действует 15 минут</p>
            <button
              onClick={handleGenerate}
              disabled={loading}
              className="text-label text-violet-500 hover:text-violet-700 flex items-center gap-1"
            >
              <RefreshCw className="h-3 w-3" />
              Обновить
            </button>
          </div>

          <div className="flex gap-2">
            <input aria-label="Ссылка для входа ученика"
              readOnly
              value={link}
              className="flex-1 text-label bg-white border border-violet-200 rounded-chip px-3 py-2 font-mono truncate"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={handleCopy}
              className="shrink-0 rounded-chip border-violet-200"
              title="Скопировать"
            >
              {copied ? (
                <Check className="h-4 w-4 text-green-600" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => window.open(link, "_blank")}
              className="shrink-0 rounded-chip border-violet-200"
              title="Открыть в новой вкладке"
            >
              <ExternalLink className="h-4 w-4" />
            </Button>
          </div>

          <p className="text-label text-violet-600">
            💡 Откройте в режиме инкогнито — иначе ваша сессия учителя заменится на сессию ученика
          </p>
        </div>
      )}
    </div>
  )
}
