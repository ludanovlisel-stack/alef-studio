// TEMPORARY preview of «Мой маршрут» and «Мои уроки» for local design work. Delete before merge.
export const dynamic = "force-dynamic"

import { notFound } from "next/navigation"
import { db } from "@/server/db"
import { AppShell } from "@/components/layout/AppShell"
import { loadLessonsList, loadProgramRoute } from "@/server/services/student-route"
import { ProgramRouteView } from "@/components/student/ProgramRouteView"
import { LessonRoute } from "@/components/student/LessonRoute"

export default async function DevRoute({ searchParams }: { searchParams: Promise<{ page?: string; at?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound()
  const { page, at } = await searchParams
  const s = await db.studentProfile.findFirst({
    where: { isKid: false, archivedAt: null, lessonAssignments: { some: {} } },
    orderBy: [{ teacher: { isDemo: "desc" } }, { lessonAssignments: { _count: "desc" } }],
    select: { id: true },
  })
  if (!s) return <p>Нет учеников</p>
  if (page === "lessons") {
    const { lessons } = await loadLessonsList(s.id)
    return <AppShell role="student" displayName="Демо"><div className="p-7"><LessonRoute lessons={lessons} prefKey="lessons-view" defaultView="list" /></div></AppShell>
  }
  const data = await loadProgramRoute(s.id)
  if (!data) return <p>Нет данных</p>
  // Preview only: ?at=N makes lesson N the current one, the ones before it done
  if (at) data.lessons = data.lessons.map((l, i) => ({ ...l, open: true, note: null, state: i < +at ? "done" : i === +at ? "current" : "open" }))
  return <AppShell role="student" displayName="Демо"><ProgramRouteView {...data} /></AppShell>
}
