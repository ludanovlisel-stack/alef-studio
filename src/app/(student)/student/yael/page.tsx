export const dynamic = "force-dynamic"
// Starting an exam may prepare the next new test with the AI after the response (up to a few minutes)
export const maxDuration = 300

import Link from "next/link"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { StartYaelButton } from "@/components/yael/StartYaelButton"

export const metadata = { title: "Экзамен YAEL" }

const dateFmt = (d: Date) => d.toLocaleDateString("ru-RU", { day: "numeric", month: "long" })

export default async function YaelHomePage() {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: {
      yaelPrep: true,
      yaelAttempts: {
        orderBy: { createdAt: "desc" },
        select: { id: true, testId: true, estimate: true, createdAt: true, finishedAt: true, essayText: true, essayScore: true, reviewedAt: true, test: { select: { title: true } } },
      },
    },
  })
  if (!student) redirect("/student/setup")

  if (!student.yaelPrep) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-10">
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Экзамен YAEL</h1>
        <p className="mt-2.5 text-ink-2">Тренировочные экзамены открывает преподаватель. Если вы готовитесь к YAEL или YAELNET — напишите ему.</p>
      </div>
    )
  }

  const open = student.yaelAttempts.find((a) => !a.finishedAt)
  const done = student.yaelAttempts.filter((a) => a.finishedAt)
  const best = done.reduce((m, a) => Math.max(m, a.estimate), 0)

  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Подготовка к YAEL / YAELNET</h1>
      <p className="mt-2.5 max-w-2xl text-small text-ink-2">
        Тренировочный экзамен в формате настоящего: три раздела по 22 вопроса за 20 минут (дополнение предложений, перефразирование,
        понимание текста) и сочинение. Каждый новый экзамен — с другими вопросами. После сдачи — разбор каждой ошибки и примерный балл 50–150.
      </p>

      <section className="lx-glass lx-rim mt-6 p-6 sm:p-7">
        {open ? (
          <>
            <p className="text-small text-lx-muted">У вас есть незаконченный экзамен</p>
            <p className="mt-1 font-display text-h3 leading-tight text-lx-text">{open.test.title}</p>
            <p className="mt-1 text-small text-lx-muted">Начат {dateFmt(open.createdAt)}. Новый экзамен откроется, когда вы сдадите этот.</p>
            <Link href={`/student/yael/${open.testId}`} data-paw="" className="ds-press lx-btn-sand mt-4 inline-flex h-11 items-center rounded-full px-6 text-small font-semibold">
              Продолжить экзамен ▶
            </Link>
          </>
        ) : (
          <>
            <p className="font-display text-h3 leading-tight text-lx-text">{done.length ? "Готовы к следующему экзамену?" : "Первый тренировочный экзамен"}</p>
            <p className="mt-1 text-small text-lx-muted">
              {done.length ? `Сдано экзаменов: ${done.length} · лучший результат ≈${best}. Следующий будет с новыми вопросами.` : "Около полутора часов. Можно выбрать тренировку без таймера."}
            </p>
            <StartYaelButton />
          </>
        )}
      </section>

      {done.length > 0 && (
        <>
          <h2 className="mt-8 text-title font-normal text-lx-text">Мои экзамены</h2>
          <ul className="mt-3 lx-glass divide-y divide-lx-cream/10 px-5">
            {done.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-small font-medium text-ink">{a.test.title} · ≈{a.estimate}</p>
                  <p className="text-label text-ink-2">
                    {dateFmt(a.finishedAt!)}
                    {a.essayText ? (a.reviewedAt ? ` · сочинение ${a.essayScore}/10` : " · сочинение на проверке") : ""}
                  </p>
                </div>
                <Link href={`/student/yael/attempts/${a.id}`} className="ds-press lx-btn-ghost inline-flex h-9 items-center rounded-full px-4 text-small font-medium">
                  Разбор
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
