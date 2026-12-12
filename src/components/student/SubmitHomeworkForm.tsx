"use client"

import { useState } from "react"
import { submitHomework } from "@/server/actions/homework"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { Loader2, Send } from "lucide-react"
import { useRouter } from "next/navigation"
import { useAttachments } from "@/components/attachments/useAttachments"
import { fieldClass } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { AttachButtons, AttachTray } from "@/components/attachments/Attachments"

interface Props {
  homeworkId: string
  initialText?: string
}

export function SubmitHomeworkForm({ homeworkId, initialText = "" }: Props) {
  const [text, setText] = useState(initialText)
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const att = useAttachments()
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (att.uploading || att.recording) return toast.error("Подождите, файл ещё загружается")
    if (!text.trim() && !att.readyIds.length) return toast.error("Напишите ответ или прикрепите фото, файл, голосовое")
    setLoading(true)
    const res = await submitHomework(homeworkId, text.trim(), undefined, att.readyIds)
    setLoading(false)
    if (res.success) {
      toast.success("Задание сдано!")
      att.clear()
      setSubmitted(true)
      router.refresh()
    } else {
      toast.error(res.error)
    }
  }

  if (submitted) {
    return (
      <div className="text-center py-6 text-small text-lx-glow">
        ✓ Задание успешно сдано. Ожидайте проверки преподавателя.
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <textarea
        rows={5}
        dir="auto"
        placeholder="Напишите ваш ответ здесь..."
        value={text}
        onChange={(e) => setText(e.target.value)}
        className={cn(fieldClass, "min-h-24 py-3 leading-relaxed text-body resize-none")}
      />
      <div className="flex flex-wrap items-center gap-2">
        <AttachButtons draft={att} />
        <span className="text-label text-lx-muted">Можно приложить фото тетради, файл или записать голосовое</span>
      </div>
      <AttachTray draft={att} />
      <Button type="submit" disabled={loading || att.uploading} className="w-full">
        {loading
          ? <><Loader2 className="w-4 h-4 me-2 animate-spin" /> Отправка...</>
          : <><Send className="w-4 h-4 me-2" /> Сдать задание</>
        }
      </Button>
    </form>
  )
}
