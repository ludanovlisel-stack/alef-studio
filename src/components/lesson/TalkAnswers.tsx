import type { TalkAnswer } from "@/lib/talk"

/** What the teacher's students said at home, as recognised text */
export function TalkAnswers({ rows }: { rows: Array<{ id: string; name: string; answers: TalkAnswer[] }> }) {
  if (!rows.length) return null
  return (
    <section className="space-y-3 rounded-card border bg-card p-4">
      <h2 className="text-lead font-semibold text-foreground">Ответы голосом</h2>
      <p className="text-small text-muted-foreground">Так сайт услышал учеников. Запись может ошибаться в отдельных словах.</p>
      {rows.map((r) => (
        <div key={r.id} className="space-y-2 border-t pt-3">
          <p className="font-medium text-foreground">{r.name} <span className="text-small font-normal text-muted-foreground">{new Date(r.answers.at(-1)!.at).toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "Asia/Jerusalem" })}</span></p>
          {r.answers.map((a) => (
            <p key={a.question} className="text-small text-muted-foreground"><bdi className="hebrew-text">{a.question}</bdi><br /><bdi className="hebrew-text text-lead text-foreground">{a.heard}</bdi></p>
          ))}
        </div>
      ))}
    </section>
  )
}
