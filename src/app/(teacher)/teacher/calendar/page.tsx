export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { CalendarView } from "@/components/calendar/CalendarView"

export const metadata = { title: "Календарь" }

export default async function CalendarPage() {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) redirect("/teacher")

  const students = await db.studentProfile.findMany({
    where: { teacherId: teacher.id, archivedAt: null, isActive: true },
    select: { id: true, firstName: true, lastName: true },
    orderBy: { firstName: "asc" },
  })

  const now = new Date()

  return (
    <CalendarView
      students={students}
      initialYear={now.getFullYear()}
      initialMonth={now.getMonth()}
    />
  )
}
