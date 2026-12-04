// TEMPORARY preview of the calendar for local design work (sign-in does not work locally; events need a session). Delete before merge.
export const dynamic = "force-dynamic"

import { notFound } from "next/navigation"
import { AppShell } from "@/components/layout/AppShell"
import { CalendarView } from "@/components/calendar/CalendarView"
import { BookingSettings } from "@/components/calendar/BookingSettings"

export default function DevCalendar() {
  if (process.env.NODE_ENV === "production") notFound()
  const now = new Date()
  return (
    <AppShell role="teacher" displayName="Тестовый">
      <div className="space-y-6">
        <div className="p-6 pb-0">
          <BookingSettings windows={[]} google={null} />
        </div>
        <CalendarView students={[{ id: "x", firstName: "Адам", lastName: "Тестовый" }]} initialYear={now.getFullYear()} initialMonth={now.getMonth()} />
      </div>
    </AppShell>
  )
}
