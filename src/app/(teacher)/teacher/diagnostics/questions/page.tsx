export const maxDuration = 300
export const dynamic = "force-dynamic"

import Link from "next/link"
import { redirect } from "next/navigation"
import { ChevronLeft, Presentation } from "lucide-react"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { HEBREW_LEVELS, getLevelLabel } from "@/lib/utils"
import { isDemoTeacherUser } from "@/server/services/demo"
import { DiagnosticQuestionsEditor } from "@/components/teacher/DiagnosticQuestionsEditor"

export const metadata = { title: "Вопросы диагностики" }

export default async function DiagnosticQuestionsPage() {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const [rows, readOnly] = await Promise.all([
    db.diagnosticQuestion.findMany({
      where: { level: { in: [...HEBREW_LEVELS] } },
      orderBy: [{ questionNum: "asc" }, { createdAt: "asc" }],
      select: { id: true, level: true, type: true, section: true, passage: true, textRu: true, textHe: true, options: true, correctAnswer: true, explanation: true, isActive: true },
    }),
    isDemoTeacherUser(session.user.id),
  ])

  return (
    <div className="p-5 max-w-3xl mx-auto space-y-5 pb-10">
      <Link href="/teacher/diagnostics" className="inline-flex items-center gap-1 text-small text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4 rtl:-scale-x-100" /> Диагностика учеников
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Вопросы диагностики</h1>
          <p className="text-muted-foreground text-small mt-1">
            Тест идёт по уровням от нулевого и устроен как экзамен окончания ульпана: язык, понимание текста и письмо. Здесь видны все задания и правильные ответы, их можно поправить, добавить свои или выключить ненужные.
          </p>
          {readOnly && <p className="text-small text-amber-700 mt-2">В демо-кабинете вопросы только для просмотра.</p>}
        </div>
        <a href="/show/diagnostic" target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-chip border px-3 py-2 text-small font-medium hover:bg-muted">
          <Presentation className="h-4 w-4" /> Провести с учеником
        </a>
      </div>
      <DiagnosticQuestionsEditor
        levels={HEBREW_LEVELS.map((l) => ({ value: l, label: getLevelLabel(l, "ru") }))}
        questions={rows.map((q) => ({ ...q, options: Array.isArray(q.options) ? (q.options as string[]) : [] }))}
        readOnly={readOnly}
      />
    </div>
  )
}
