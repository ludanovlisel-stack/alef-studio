"use client"

import { useState } from "react"
import { reviewHomework } from "@/server/actions/homework"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"

interface Props {
  homeworkId: string
  initialFeedback?: string
  initialScore?: number
}

export function ReviewHomeworkForm({ homeworkId, initialFeedback = "", initialScore }: Props) {
  const [feedback, setFeedback] = useState(initialFeedback)
  const [score, setScore] = useState<string>(initialScore !== undefined ? String(initialScore) : "")
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const res = await reviewHomework({
      homeworkId,
      feedback: feedback.trim() || undefined,
      score: score !== "" ? parseInt(score) : undefined,
    })
    setLoading(false)
    if (res.success) {
      toast.success("Отзыв сохранён")
    } else {
      toast.error(res.error)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 mt-4 pt-4 border-t border-border">
      <div>
        <label className="text-label text-muted-foreground mb-1.5 block">Оценка (0–100, необязательно)</label>
        <input
          type="number"
          min={0}
          max={100}
          placeholder="—"
          value={score}
          onChange={(e) => setScore(e.target.value)}
          className="w-24 border border-border rounded-chip px-3 py-1.5 text-small bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </div>
      <div>
        <label className="text-label text-muted-foreground mb-1.5 block">Комментарий</label>
        <textarea
          rows={3}
          placeholder="Ваш отзыв ученику..."
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          className="w-full border border-border rounded-chip px-3 py-2 text-small bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
        />
      </div>
      <Button type="submit" size="sm" disabled={loading}>
        {loading && <Loader2 className="w-3 h-3 me-2 animate-spin" />}
        Сохранить отзыв
      </Button>
    </form>
  )
}
