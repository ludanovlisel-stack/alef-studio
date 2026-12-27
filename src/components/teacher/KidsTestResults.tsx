import { db } from "@/server/db"
import { groupLabel, KIDS_PARTS, stepLabel, type KidsStepResult } from "@/lib/kids-test"

const MARK = { 1: "получилось", 0.5: "с подсказкой", 0: "пока нет" } as const

/** Results of the children's test in the student's card, the newest first */
export async function KidsTestResults({ studentId }: { studentId: string }) {
  const rows = await db.kidsTestResult.findMany({ where: { studentId }, orderBy: { createdAt: "desc" }, take: 10 })
  if (!rows.length) return null
  return (
    <section className="mb-6 space-y-3">
      <h2 className="font-semibold text-foreground">Детский тест</h2>
      {rows.map((r) => {
        const steps = (Array.isArray(r.steps) ? r.steps : []) as unknown as KidsStepResult[]
        return (
          <details key={r.id} className="rounded-card border bg-card">
            <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3 text-small">
              <span className="font-medium text-foreground">{stepLabel(r.ageGroup, r.finalStep)}</span>
              <span className="text-muted-foreground">{groupLabel(r.ageGroup)} · {r.createdAt.toLocaleDateString("ru-RU", { timeZone: "Asia/Jerusalem" })}</span>
            </summary>
            <div className="space-y-4 border-t px-4 py-3">
              {steps.map((s) => (
                <div key={s.step} className="space-y-2">
                  <p className="text-small font-medium text-foreground">{stepLabel(r.ageGroup, s.step)}: {s.score} из 100</p>
                  <p className="text-small text-muted-foreground">{KIDS_PARTS.filter((p) => s.parts[p.key] !== undefined).map((p) => `${p.label}: ${s.parts[p.key]}`).join(" · ")}</p>
                  <ul className="space-y-1.5">
                    {s.answers.map((a, i) => (
                      <li key={i} className="flex items-start justify-between gap-3 text-small">
                        <span className="min-w-0 text-foreground">{a.task}{a.he && <> <bdi className="hebrew-text">{a.he}</bdi></>}{a.answer && <span className="text-muted-foreground"> Ответ: <bdi>{a.answer}</bdi></span>}</span>
                        <span className="shrink-0 text-muted-foreground">{MARK[a.mark]}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </details>
        )
      })}
    </section>
  )
}
