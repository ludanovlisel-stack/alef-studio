"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import ExerciseEngine from "@/components/exercise/ExerciseEngine"
import { submitHomework } from "@/server/actions/homework"
import { useAttachments } from "@/components/attachments/useAttachments"
import { AttachButtons, AttachTray } from "@/components/attachments/Attachments"
import { homeworkExerciseData, type HomeworkDraftExercise, type HomeworkExerciseResult } from "@/lib/homework-exercises"

interface Props {
  homeworkId: string
  exercises: HomeworkDraftExercise[]
  level: string
  /** There is a written task to answer in the text box */
  hasWritingTask: boolean
}

/** The student does the homework's exercises (checked right away) and the written task, then hands it in */
export function HomeworkExercisesForm({ homeworkId, exercises, level, hasWritingTask }: Props) {
  const router = useRouter()
  const [results, setResults] = useState<Record<string, HomeworkExerciseResult>>({})
  const [text, setText] = useState("")
  const [loading, setLoading] = useState(false)
  const att = useAttachments()
  const done = Object.keys(results).length
  const allDone = done >= exercises.length

  async function submit() {
    if (!allDone) {
      toast.error(`Сначала выполните все упражнения (${done} из ${exercises.length})`)
      return
    }
    if (att.uploading || att.recording) {
      toast.error("Подождите, файл ещё загружается")
      return
    }
    if (hasWritingTask && !text.trim() && !att.readyIds.length) {
      toast.error("Напишите ответ на письменное задание или прикрепите фото, голосовое")
      return
    }
    setLoading(true)
    const res = await submitHomework(homeworkId, text.trim(), Object.values(results), att.readyIds)
    setLoading(false)
    if (res.success) {
      toast.success("Задание сдано!")
      router.refresh()
    } else toast.error(res.error)
  }

  return (
    <div className="space-y-4">
      <div className="space-y-4">
        {exercises.map((ex, i) => (
          <div key={ex.key}>
            <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-lx-sand/85">Упражнение {i + 1} из {exercises.length}</p>
            <ExerciseEngine
              exercise={homeworkExerciseData(ex, level)}
              localCheck
              onComplete={(r) => setResults((prev) => ({ ...prev, [ex.key]: { key: ex.key, isCorrect: r.isCorrect, ...(r.pending ? { pending: true } : {}), answer: r.answer ?? null } }))}
            />
          </div>
        ))}
      </div>

      <div className="lx-glass lx-rim p-5 sm:p-6 space-y-3">
        <p className="text-sm font-semibold text-lx-text">{hasWritingTask ? "Письменное задание — ваш ответ" : "Комментарий преподавателю (необязательно)"}</p>
        <textarea
          rows={5}
          dir="auto"
          placeholder={hasWritingTask ? "Напишите ответ на иврите…" : "Если хотите что-то спросить или добавить"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full rounded-[14px] border border-[rgba(246,230,204,0.2)] bg-[rgba(4,31,36,0.55)] px-3.5 py-3 text-lx-text placeholder:text-lx-muted/70 focus:border-[rgba(246,230,204,0.45)] focus:outline-none focus:ring-2 focus:ring-[rgba(223,189,145,0.25)] text-base resize-y"
        />
        <div className="flex flex-wrap items-center gap-2">
          <AttachButtons draft={att} />
          <span className="text-xs text-lx-muted">Можно приложить фото тетради, файл или записать голосовое</span>
        </div>
        <AttachTray draft={att} />
        <p className="text-xs text-lx-muted">
          Упражнений выполнено: {done} из {exercises.length}
          {done > 0 && <> · верно {Object.values(results).filter((r) => r.isCorrect).length}</>}
        </p>
        <Button onClick={submit} disabled={loading || att.uploading} className="w-full" paw>
          {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
          Сдать задание
        </Button>
      </div>
    </div>
  )
}
