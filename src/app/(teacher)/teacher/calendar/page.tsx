export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { CalendarView } from "@/components/calendar/CalendarView"
import { BookingSettings } from "@/components/calendar/BookingSettings"
import { getBookingSetup } from "@/server/actions/booking"

export const metadata = { title: "Календарь" }

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) redirect("/teacher")

  const [students, setup, sp] = await Promise.all([
    db.studentProfile.findMany({
      where: { teacherId: teacher.id, archivedAt: null, isActive: true },
      select: { id: true, firstName: true, lastName: true },
      orderBy: { firstName: "asc" },
    }),
    getBookingSetup(),
    searchParams,
  ])

  const now = new Date()

  return (
    <div className="space-y-6">
      <div className="p-6 pb-0">
        <BookingSettings windows={setup?.windows ?? []} google={setup?.google ?? null} notice={sp.google} />
      </div>
      <CalendarView
        students={students}
        initialYear={now.getFullYear()}
        initialMonth={now.getMonth()}
      />
    </div>
  )
}
