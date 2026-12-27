export const dynamic = "force-dynamic"

import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { HEBREW_LEVELS, getLevelLabel } from "@/lib/utils"
import { ShowDiagnostic } from "@/components/diagnostic/ShowDiagnostic"

export const metadata = { title: "Диагностика уровня" }

// «Провести с учеником»: the level test on the shared screen of a trial lesson. Only the teacher opens it;
// the person does not need an account. The result is saved only to a student the teacher picks at the end
// (or came from: ?student=…).
export default async function ShowDiagnosticPage({ searchParams }: { searchParams: Promise<{ student?: string }> }) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const rows = await db.diagnosticQuestion.findMany({
    where: { isActive: true, level: { in: [...HEBREW_LEVELS] } },
    orderBy: [{ questionNum: "asc" }, { createdAt: "asc" }],
    select: { id: true, level: true, type: true, section: true, passage: true, textRu: true, textHe: true, options: true, correctAnswer: true, explanation: true },
  })

  const levels = HEBREW_LEVELS.map((l) => ({
    value: l,
    label: getLevelLabel(l, "ru"),
    questions: rows.filter((q) => q.level === l).map((q) => ({
      id: q.id, type: q.type, section: q.section, passage: q.passage, textRu: q.textRu, textHe: q.textHe, correctAnswer: q.correctAnswer, explanation: q.explanation,
      options: Array.isArray(q.options) ? (q.options as string[]) : [],
    })),
  })).filter((l) => l.questions.length > 0)

  const { student } = await searchParams
  const students = await db.studentProfile.findMany({
    where: { teacher: { userId: session.user.id }, isActive: true, archivedAt: null },
    select: { id: true, firstName: true, lastName: true },
    orderBy: { firstName: "asc" },
  })

  return (
    <ShowDiagnostic
      levels={levels}
      students={students.map((s) => ({ id: s.id, name: [s.firstName, s.lastName].filter(Boolean).join(" ") }))}
      studentId={student}
    />
  )
}
