export const dynamic = "force-dynamic"
// Starting an exam may prepare the next new test with the AI after the response (up to a few minutes)

import Link from "next/link"
import { redirect } from "next/navigation"
import { AppShell } from "@/components/layout/AppShell"
import { db } from "@/server/db"
import { StartYaelButton } from "@/components/yael/StartYaelButton"


const dateFmt = (d: Date) => d.toLocaleDateString("ru-RU", { day: "numeric", month: "long" })

export default async function YaelHomePage() {
  const demo = await db.studentProfile.findFirst({ where: { yaelPrep: true }, select: { userId: true } }) ?? await db.studentProfile.findFirst({ select: { userId: true } })
  const session = { user: { id: demo!.userId } }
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

  student.yaelPrep = true // preview: show the prepared view
  if (!student.yaelPrep) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-10">
        <h1 className="text-[38px] leading-tight text-lx-text">Экзамен YAEL</h1>
        <p className="mt-2 text-ink-2">Тренировочные экзамены открывает преподаватель. Если вы готовитесь к YAEL или YAELNET — напишите ему.</p>
      </div>
    )
  }

  const open = student.yaelAttempts.find((a) => !a.finishedAt)
  const done = student.yaelAttempts.filter((a) => a.finishedAt)
  const best = done.reduce((m, a) => Math.max(m, a.estimate), 0)

  return (<AppShell role="student" displayName="Демо">
    <div className="mx-auto max-w-3xl px-5 py-8">
      <h1 className="text-[38px] leading-tight text-lx-text">Подготовка к YAEL / YAELNET</h1>
      <p className="mt-1 max-w-2xl text-sm text-ink-2">
        Тренировочный экзамен в формате настоящего: три раздела по 22 вопроса за 20 минут (дополнение предложений, перефразирование,
        понимание текста) и сочинение. Каждый новый экзамен — с другими вопросами. После сдачи — разбор каждой ошибки и примерный балл 50–150.
      </p>

      <section className="lx-glass lx-rim mt-6 p-6 sm:p-7">
        {open ? (
          <>
            <p className="text-sm text-lx-muted">У вас есть незаконченный экзамен</p>
            <p className="mt-1 font-display text-[28px] leading-tight text-lx-text">{open.test.title}</p>
            <p className="mt-1 text-sm text-lx-muted">Начат {dateFmt(open.createdAt)}. Новый экзамен откроется, когда вы сдадите этот.</p>
            <Link href={`/student/yael/${open.testId}`} data-paw="" className="lx-btn-sand mt-4 inline-flex h-11 items-center rounded-full px-6 text-sm font-semibold">
              Продолжить экзамен ▶
            </Link>
          </>
        ) : (
          <>
            <p className="font-display text-[28px] leading-tight text-lx-text">{done.length ? "Готовы к следующему экзамену?" : "Первый тренировочный экзамен"}</p>
            <p className="mt-1 text-sm text-lx-muted">
              {done.length ? `Сдано экзаменов: ${done.length} · лучший результат ≈${best}. Следующий будет с новыми вопросами.` : "Около полутора часов. Можно выбрать тренировку без таймера."}
            </p>
            <StartYaelButton />
          </>
        )}
      </section>

      {done.length > 0 && (
        <>
          <h2 className="mt-8 text-[24px] font-normal text-lx-text">Мои экзамены</h2>
          <ul className="mt-3 lx-glass divide-y divide-[rgba(246,230,204,0.1)] px-5">
            {done.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium text-ink">{a.test.title} · ≈{a.estimate}</p>
                  <p className="text-xs text-ink-2">
                    {dateFmt(a.finishedAt!)}
                    {a.essayText ? (a.reviewedAt ? ` · сочинение ${a.essayScore}/10` : " · сочинение на проверке") : ""}
                  </p>
                </div>
                <Link href={`/student/yael/attempts/${a.id}`} className="lx-btn-ghost inline-flex h-9 items-center rounded-full px-4 text-sm font-medium">
                  Разбор
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div></AppShell>
  )
}
