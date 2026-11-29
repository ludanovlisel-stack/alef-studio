"use client"

import { useState } from "react"
import { submitHomework } from "@/server/actions/homework"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { Loader2, Send } from "lucide-react"

interface Props {
  homeworkId: string
  initialText?: string
}

export function SubmitHomeworkForm({ homeworkId, initialText = "" }: Props) {
  const [text, setText] = useState(initialText)
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const res = await submitHomework(homeworkId, text.trim())
    setLoading(false)
    if (res.success) {
      toast.success("Задание сдано!")
      setSubmitted(true)
    } else {
      toast.error(res.error)
    }
  }

  if (submitted) {
    return (
      <div className="text-center py-6 text-sm text-green-700 dark:text-green-300">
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
        className="w-full border border-border rounded-lg px-3 py-2.5 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
      />
      <Button type="submit" disabled={loading} className="w-full">
        {loading
          ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Отправка...</>
          : <><Send className="w-4 h-4 mr-2" /> Сдать задание</>
        }
      </Button>
    </form>
  )
}
