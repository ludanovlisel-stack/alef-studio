"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import ExerciseEngine from "@/components/exercise/ExerciseEngine"
import { submitHomework } from "@/server/actions/homework"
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
  const done = Object.keys(results).length
  const allDone = done >= exercises.length

  async function submit() {
    if (!allDone) {
      toast.error(`Сначала выполните все упражнения (${done} из ${exercises.length})`)
      return
    }
    if (hasWritingTask && !text.trim()) {
      toast.error("Напишите ответ на письменное задание")
      return
    }
    setLoading(true)
    const res = await submitHomework(homeworkId, text.trim(), Object.values(results))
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
            <p className="text-xs text-muted-foreground mb-1.5">Упражнение {i + 1} из {exercises.length}</p>
            <ExerciseEngine
              exercise={homeworkExerciseData(ex, level)}
              localCheck
              onComplete={(r) => setResults((prev) => ({ ...prev, [ex.key]: { key: ex.key, isCorrect: r.isCorrect, answer: r.answer ?? null } }))}
            />
          </div>
        ))}
      </div>

      <div className="bg-card border rounded-xl p-5 space-y-3">
        <p className="text-sm font-semibold">{hasWritingTask ? "Письменное задание — ваш ответ" : "Комментарий преподавателю (необязательно)"}</p>
        <textarea
          rows={5}
          dir="auto"
          placeholder={hasWritingTask ? "Напишите ответ на иврите…" : "Если хотите что-то спросить или добавить"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full border border-border rounded-lg px-3 py-2.5 text-base bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 resize-y"
        />
        <p className="text-xs text-muted-foreground">
          Упражнений выполнено: {done} из {exercises.length}
          {done > 0 && <> · верно {Object.values(results).filter((r) => r.isCorrect).length}</>}
        </p>
        <Button onClick={submit} disabled={loading} className="w-full">
          {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
          Сдать задание
        </Button>
      </div>
    </div>
  )
}
