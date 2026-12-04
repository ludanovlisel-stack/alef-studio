export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { loadProgramRoute } from "@/server/services/student-route"
import { ProgramRouteView } from "@/components/student/ProgramRouteView"

export const metadata = { title: "Моя программа" }

export default async function StudentProgramPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id }, select: { id: true } })
  if (!student) redirect("/login")

  const data = await loadProgramRoute(student.id)
  if (!data) redirect("/login")
  return <ProgramRouteView {...data} />
}
