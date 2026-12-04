export const dynamic = "force-dynamic"

import { AppShell } from "@/components/layout/AppShell"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { ClipboardList, Clock, AlertCircle, CheckCircle2, ChevronRight, BookOpen } from "lucide-react"


export default async function StudentHomeworkPage() {
  const demo = await db.studentProfile.findFirst({ where: { homeworks: { some: {} } }, orderBy: [{ teacher: { isDemo: "desc" } }], select: { userId: true } })
  const session = { user: { id: demo!.userId } }

  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id } })
  if (!student) redirect("/student/setup")

  const homeworks = await db.homeworkAssignment.findMany({
    where: { studentId: student.id },
    include: {
      lesson: { select: { id: true, titleRu: true } },
      submission: { select: { submittedAt: true } },
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  })

  const now = new Date()
  const pending = homeworks.filter((h) => ["NOT_STARTED", "IN_PROGRESS"].includes(h.status))
  const submitted = homeworks.filter((h) => h.status === "SUBMITTED")
  const reviewed = homeworks.filter((h) => h.status === "REVIEWED")

  const day = (d: Date) => new Date(d).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })

  return (<AppShell role="student" displayName="Демо">
    <div className="mx-auto max-w-3xl px-5 py-6 sm:px-8 sm:py-8">
      <header className="flex items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.45)]">
          <ClipboardList className="h-7 w-7 text-lx-sand drop-shadow-[0_0_8px_rgba(223,189,145,0.4)]" strokeWidth={1.4} />
        </span>
        <div className="min-w-0">
          <h1 className="text-[36px] leading-tight text-lx-text sm:text-[42px]">Домашние задания</h1>
          <p className="mt-1.5 text-sm text-lx-muted">Задания от преподавателя</p>
        </div>
      </header>

      {homeworks.length === 0 ? (
        <div className="lx-glass lx-rim mt-8 flex flex-col items-center px-6 py-14 text-center">
          <ClipboardList className="mb-4 h-12 w-12 text-lx-sand/50" strokeWidth={1.2} />
          <p className="text-[24px] text-lx-text font-display">Заданий пока нет</p>
          <p className="mt-1 text-sm text-lx-muted">Преподаватель ещё не назначил домашние задания</p>
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {pending.length > 0 && (
            <Section title="Нужно сделать" count={pending.length}>
              {pending.map((hw) => {
                const isOverdue = !!hw.dueDate && hw.dueDate < now
                return (
                  <Row
                    key={hw.id}
                    href={`/dev-homework/${hw.id}`}
                    tone={isOverdue ? "coral" : "sand"}
                    icon={isOverdue ? AlertCircle : ClipboardList}
                    title={hw.title}
                    badge={isOverdue ? "Просрочено" : null}
                  >
                    {hw.lesson && <span className="flex items-center gap-1"><BookOpen className="h-3 w-3" />{hw.lesson.titleRu}</span>}
                    {hw.dueDate && (
                      <span className={`flex items-center gap-1 ${isOverdue ? "text-lx-coral" : ""}`}>
                        <Clock className="h-3 w-3" /> до {day(hw.dueDate)}
                      </span>
                    )}
                  </Row>
                )
              })}
            </Section>
          )}

          {submitted.length > 0 && (
            <Section title="На проверке" count={submitted.length}>
              {submitted.map((hw) => (
                <Row key={hw.id} href={`/dev-homework/${hw.id}`} tone="muted" icon={Clock} title={hw.title}>
                  {hw.submission && <span>Сдано {day(hw.submission.submittedAt)}</span>}
                </Row>
              ))}
            </Section>
          )}

          {reviewed.length > 0 && (
            <Section title="Проверены" count={reviewed.length}>
              {reviewed.map((hw) => (
                <Row key={hw.id} href={`/dev-homework/${hw.id}`} tone="glow" icon={CheckCircle2} title={hw.title} />
              ))}
            </Section>
          )}
        </div>
      )}
    </div></AppShell>
  )
}

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-[12px] font-semibold uppercase tracking-[0.16em] text-lx-sand/85 font-sans">
        {title} <span className="text-lx-muted">· {count}</span>
      </h2>
      <div className="space-y-2.5">{children}</div>
    </section>
  )
}

const TONE = {
  sand: "border-[rgba(246,230,204,0.4)] bg-[rgba(223,189,145,0.14)] text-lx-sand",
  coral: "border-[rgba(216,148,137,0.55)] bg-[rgba(216,148,137,0.16)] text-lx-coral",
  muted: "border-[rgba(246,230,204,0.22)] bg-[rgba(4,31,36,0.5)] text-lx-cream",
  glow: "border-[rgba(131,198,190,0.5)] bg-[rgba(40,124,121,0.3)] text-lx-glow",
} as const

function Row({ href, tone, icon: Icon, title, badge, children }: {
  href: string
  tone: keyof typeof TONE
  icon: React.ComponentType<{ className?: string }>
  title: string
  badge?: string | null
  children?: React.ReactNode
}) {
  return (
    <Link href={href} className="lx-glass group flex items-center gap-4 p-4 transition-colors hover:border-[rgba(246,230,204,0.35)]">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${TONE[tone]}`}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[15px] font-medium text-lx-text">{title}</span>
          {badge && <span className="rounded-full border border-[rgba(216,148,137,0.5)] px-2 py-0.5 text-xs font-semibold text-lx-coral">{badge}</span>}
        </div>
        {children && <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-lx-muted">{children}</div>}
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-lx-cream/60 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
    </Link>
  )
}
