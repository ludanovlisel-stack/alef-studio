export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import DiagnosticStart from "@/components/diagnostic/DiagnosticStart"
import DiagnosticComplete from "@/components/diagnostic/DiagnosticComplete"
import { getLevelLabel } from "@/lib/utils"

export default async function DiagnosticPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    include: {
      diagnostics: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          attempts: {
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
  })

  if (!student) redirect("/student")

  const latestSession = student.diagnostics[0]
  const isCompleted = latestSession?.status === "COMPLETED"
  const isInProgress = latestSession?.status === "IN_PROGRESS"

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Диагностика уровня</h1>
        <p className="text-muted-foreground mt-2">
          Определим ваш уровень иврита с помощью небольшого теста
        </p>
      </div>

      {isCompleted && latestSession ? (
        <DiagnosticComplete
          finalLevel={latestSession.finalLevel ?? latestSession.currentLevel}
          levelLabel={getLevelLabel(
            (latestSession.finalLevel ?? latestSession.currentLevel) as string,
            "ru"
          )}
          attempts={latestSession.attempts}
        />
      ) : (
        <DiagnosticStart
          existingSessionId={isInProgress ? latestSession?.id : undefined}
          currentLevel={student.currentLevel}
        />
      )}
    </div>
  )
}
