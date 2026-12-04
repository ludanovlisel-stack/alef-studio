// TEMPORARY preview of the student cabinet for local design work (sign-in does not work locally). Delete before merge.
export const dynamic = "force-dynamic"

import { notFound } from "next/navigation"
import { db } from "@/server/db"
import { AppShell } from "@/components/layout/AppShell"
import { loadStudentHome } from "@/server/services/student-dashboard"
import { StudentHome } from "@/components/dashboard/StudentHome"

export default async function DevStudent() {
  if (process.env.NODE_ENV === "production") notFound()
  const candidates = await db.studentProfile.findMany({
    where: { isKid: false, archivedAt: null, diagnostics: { some: { status: "COMPLETED" } } },
    orderBy: [{ teacher: { isDemo: "desc" } }, { lessonAssignments: { _count: "desc" } }],
    select: { userId: true, firstName: true, lastName: true },
    take: 1,
  })
  const s = candidates[0]
  if (!s) return <p>Нет учеников</p>
  const res = await loadStudentHome(s.userId)
  if ("redirect" in res) return <p>redirect {res.redirect}</p>
  return (
    <AppShell role="student" displayName={`${s.firstName} ${s.lastName}`} layout="bento">
      <StudentHome data={res.data} />
    </AppShell>
  )
}
