"use client"

import { useState } from "react"
import { submitHomework } from "@/server/actions/homework"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { Loader2, Send } from "lucide-react"
import { useRouter } from "next/navigation"
import { useAttachments } from "@/components/attachments/useAttachments"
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
      <div className="text-center py-6 text-sm text-lx-glow">
        ✓ Задание успешно сдано. Ожидайте проверки преподавателя.
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <textarea
        rows={5}
        placeholder="Напишите ваш ответ здесь..."
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="w-full rounded-[14px] border border-[rgba(246,230,204,0.2)] bg-[rgba(4,31,36,0.55)] px-3.5 py-3 text-lx-text placeholder:text-lx-muted/70 focus:border-[rgba(246,230,204,0.45)] focus:outline-none focus:ring-2 focus:ring-[rgba(223,189,145,0.25)] text-[15px] resize-none"
      />
      <div className="flex flex-wrap items-center gap-2">
        <AttachButtons draft={att} />
        <span className="text-xs text-lx-muted">Можно приложить фото тетради, файл или записать голосовое</span>
      </div>
      <AttachTray draft={att} />
      <Button type="submit" disabled={loading || att.uploading} className="w-full">
        {loading
          ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Отправка...</>
          : <><Send className="w-4 h-4 mr-2" /> Сдать задание</>
        }
      </Button>
    </form>
  )
}
