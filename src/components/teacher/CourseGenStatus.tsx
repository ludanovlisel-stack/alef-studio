"use client"

import { useEffect, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { resumeCourseGeneration } from "@/server/actions/course-ai"

/** Progress of a course the AI is writing; the page refreshes itself until all lessons are ready */
export function CourseGenStatus({ courseId, done, total, failed, waiting, stalled }: {
  courseId: string; done: number; total: number; failed: number; waiting: number; stalled: boolean
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  useEffect(() => {
    if (!waiting) return
    const t = setInterval(() => router.refresh(), 15_000)
    return () => clearInterval(t)
  }, [waiting, router])
  if (!total) return null
  return (
    <div className="mb-5 rounded-card border border-amber-200 bg-amber-50 px-4 py-3 text-small text-amber-900">
      {waiting > 0 ? (
        <p className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> ИИ пишет уроки: готово {done} из {total}. Страницу можно закрыть — работа идёт на сервере.</p>
      ) : (
        <p>Все уроки созданы{failed ? `, кроме ${failed} — их можно заполнить вручную или в редакторе урока с ИИ` : ""}. Проверьте их кнопкой «Проверить иврит» и опубликуйте курс.</p>
      )}
      {stalled && (
        <button type="button" disabled={pending}
          onClick={() => start(async () => { const r = await resumeCourseGeneration(courseId); if (!r.success) { toast.error(r.error ?? "Не получилось"); return } toast.success("Продолжаю создавать уроки"); router.refresh() })}
          className="mt-2 font-medium underline underline-offset-2">
          Похоже, создание остановилось — продолжить
        </button>
      )}
    </div>
  )
}
