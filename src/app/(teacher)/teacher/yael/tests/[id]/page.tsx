export const dynamic = "force-dynamic"
// ChatGPT rewrites questions in server actions on this page
export const maxDuration = 300

import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { toYaelTestData } from "@/server/services/yael"
import { Presentation } from "lucide-react"
import { TYPE_LABEL } from "@/lib/yael"
import { YaelEssayTopicEditor, YaelPassageCard, YaelQuestionCard, YaelTestActions } from "@/components/yael/YaelTeacherControls"

export const metadata = { title: "Тест YAEL" }

export default async function YaelTestPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const { id } = await params
  const row = await db.yaelTest.findUnique({ where: { id } })
  if (!row) notFound()
  const t = toYaelTestData(row)
  return (
    <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8 sm:py-8">
      <Link href="/teacher/yael" className="text-small font-medium text-ink-2 underline underline-offset-2">← YAEL / YAELNET</Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">{t.title}</h1>
          <p className="text-small text-ink-2">{t.isActive ? "Виден ученикам" : "Скрыт — проверьте вопросы и покажите ученикам"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/show/yael?test=${t.id}`} target="_blank" rel="noopener"
            className="ds-press inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-label font-medium text-white hover:bg-ink-hover">
            <Presentation className="h-3.5 w-3.5" /> Провести урок по этому тесту
          </a>
          <YaelTestActions id={t.id} isActive={t.isActive} />
        </div>
      </div>
      <p className="mt-3 text-small text-ink-2">
        Вопросы идут в том порядке, как на экзамене. Правильный ответ выделен зелёным. Карандаш — исправить вопрос
        (там же можно попросить ChatGPT переделать его), корзина — убрать неудачный.
      </p>

      {t.content.sections.map((sec, si) => (
        <section key={si} className="mt-8">
          <h2 className="text-title font-normal text-ink">Раздел {si + 1} · {sec.questions.length} вопросов · {sec.minutes} мин</h2>
          <div className="mt-3 space-y-2">
            {sec.questions.map((q, qi) => {
              const prev = sec.questions[qi - 1]
              const newBlock = !prev || prev.type !== q.type || prev.passage !== q.passage
              return (
                <div key={q.id}>
                  {newBlock && (
                    <p className="mt-4 mb-1 text-small font-medium text-ink">
                      <span className="font-hebrew" dir="rtl">{TYPE_LABEL[q.type].he}</span> · {TYPE_LABEL[q.type].ru}
                      {q.passage !== null && ` · текст ${q.passage + 1}`}
                    </p>
                  )}
                  {newBlock && q.passage !== null && sec.passages[q.passage] && (
                    <YaelPassageCard testId={t.id} sectionIndex={si} passageIndex={q.passage} text={sec.passages[q.passage]} />
                  )}
                  <YaelQuestionCard testId={t.id} index={qi} q={q} />
                </div>
              )
            })}
          </div>
        </section>
      ))}

      <YaelEssayTopicEditor testId={t.id} topic={t.content.essay.topic} minutes={t.content.essay.minutes} />
    </div>
  )
}
