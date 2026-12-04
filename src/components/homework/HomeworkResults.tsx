import { CheckCircle2, XCircle } from "lucide-react"
import { EXERCISE_TYPE_LABELS, type ExerciseType } from "@/types/exercise"
import { formatAnswer, type HomeworkAnswers, type HomeworkDraftExercise } from "@/lib/homework-exercises"

/** How the homework's exercises went; the teacher also sees the student's answers next to the right ones */
export function HomeworkResults({
  exercises, answers, showAnswers,
}: { exercises: HomeworkDraftExercise[]; answers: HomeworkAnswers | null; showAnswers?: boolean }) {
  const results = new Map((answers?.results ?? []).map((r) => [r.key, r]))
  const correct = exercises.filter((e) => results.get(e.key)?.isCorrect).length
  return (
    <div className="bg-card border rounded-xl p-5 mb-5">
      <p className="text-sm font-semibold mb-3">
        Упражнения: {correct} из {exercises.length} верно
      </p>
      <ul className="space-y-2">
        {exercises.map((ex, i) => {
          const r = results.get(ex.key)
          return (
            <li key={ex.key} className="flex items-start gap-2 text-sm">
              {r?.isCorrect
                ? <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
                : <XCircle className={r ? "w-4 h-4 text-red-500 shrink-0 mt-0.5" : "w-4 h-4 text-muted-foreground shrink-0 mt-0.5"} />}
              <div className="min-w-0">
                <p>{i + 1}. {ex.titleRu} <span className="text-xs text-muted-foreground">· {EXERCISE_TYPE_LABELS[ex.type as ExerciseType] ?? ex.type}</span></p>
                {!r && <p className="text-xs text-muted-foreground">не выполнено</p>}
                {showAnswers && r && !r.isCorrect && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Ответ: <span dir="auto" className="text-red-700">{formatAnswer(r.answer)}</span>
                    {" · "}верно: <span dir="auto" className="text-green-700">{formatAnswer(ex.correctAnswer)}</span>
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
