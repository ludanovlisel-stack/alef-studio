// TEMPORARY preview of the teacher cabinet for local design work (sign-in does not work locally). Delete before merge.
export const dynamic = "force-dynamic"

import { notFound } from "next/navigation"
import { db } from "@/server/db"
import { AppShell } from "@/components/layout/AppShell"
import { loadTeacherHome } from "@/server/services/teacher-dashboard"
import { TeacherHome } from "@/components/dashboard/TeacherHome"

export default async function DevTeacher({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound()
  const { group } = await searchParams
  const teacher = await db.teacherProfile.findFirst({
    orderBy: { isDemo: "desc" },
    select: { id: true, user: { select: { name: true } } },
  })
  if (!teacher) return <p>Нет преподавателя</p>
  const data = await loadTeacherHome(teacher.id, group === "children" ? "children" : group === "adults" ? "adults" : "all")
  return (
    <AppShell role="teacher" displayName={teacher.user.name ?? "Преподаватель"} layout="bento">
      <TeacherHome data={data} />
    </AppShell>
  )
}
