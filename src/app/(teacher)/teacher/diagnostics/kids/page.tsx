export const maxDuration = 300
export const dynamic = "force-dynamic"

import Link from "next/link"
import { redirect } from "next/navigation"
import { ChevronLeft, Presentation } from "lucide-react"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { isDemoTeacherUser } from "@/server/services/demo"
import { toKidsTask } from "@/server/services/kids-test"
import { KidsTestEditor } from "@/components/teacher/KidsTestEditor"

export const metadata = { title: "Детский тест" }

export default async function KidsTestPage() {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")
  const [rows, readOnly] = await Promise.all([
    db.kidsTestQuestion.findMany({ orderBy: [{ step: "asc" }, { position: "asc" }] }),
    isDemoTeacherUser(session.user.id),
  ])

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-5 pb-10">
      <Link href="/teacher/diagnostics" className="inline-flex min-h-11 items-center gap-1 text-small text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> Диагностика учеников
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl">
          <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Детский тест</h1>
          <p className="mt-1 text-small text-muted-foreground">
            Вы показываете экран, ребёнок отвечает вслух, вы отмечаете. В тест попадают только утверждённые вами задания.
          </p>
          {readOnly && <p className="mt-2 text-small text-muted-foreground">В демо-кабинете задания только для просмотра.</p>}
        </div>
        <a href="/show/kids-test" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-2 rounded-chip border px-3 text-small font-medium hover:bg-muted">
          <Presentation className="h-4 w-4" aria-hidden="true" /> Провести с ребёнком
        </a>
      </div>
      <KidsTestEditor readOnly={readOnly} rows={rows.map((q) => ({ ...toKidsTask(q), group: q.ageGroup, step: q.step, approved: !!q.approvedAt }))} />
    </div>
  )
}
