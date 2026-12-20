import { db } from "@/server/db"
import { studentGoogleClasses } from "@/server/services/lesson-access"

// Packages of lessons a student paid for, and how many are left.
// Every class that has begun since the day of payment uses one lesson: the site's calendar
// (lessons and make-ups that were not cancelled) and the student's classes in the teacher's Google Calendar.
// Classes go to the packages in order: the oldest package that was paid by that day, has not expired
// and still has lessons. The teacher's corrections (+1 written off, −1 given back) count on top.
// A class that no package covers is shown to the teacher as «без пакета».

const TZ = "Asia/Jerusalem"
const dayOf = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" })

export interface PackageView {
  id: string
  lessons: number
  priceIls: number | null
  paidAt: string
  expiresAt: string | null
  note: string | null
  /** Classes counted against it */
  held: number
  /** The teacher's corrections, summed (+ written off, − given back) */
  corrected: number
  left: number
  state: "active" | "used" | "expired"
  adjustments: { id: string; delta: number; reason: string | null; createdAt: string }[]
}

export interface PackagesSummary {
  packages: PackageView[]
  /** The package lessons are being taken from now, if any */
  current: PackageView | null
  /** Classes since the first payment that no package covered */
  uncovered: number
}

/** Israel calendar day of a moment, as YYYY-MM-DD: a package bought on a day covers that whole day */
const day = (d: Date) => dayOf.format(d)

export async function studentPackages(studentId: string, now = new Date()): Promise<PackagesSummary> {
  const rows = await db.lessonPackage.findMany({
    where: { studentId, deletedAt: null },
    orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }],
    include: { adjustments: { orderBy: { createdAt: "asc" } } },
  })
  if (!rows.length) return { packages: [], current: null, uncovered: 0 }

  const since = rows[0].paidAt
  const sinceDay = day(since)
  const profile = await db.studentProfile.findUnique({
    where: { id: studentId },
    select: { teacher: { select: { id: true, userId: true } } },
  })
  const [events, google] = await Promise.all([
    db.calendarEvent.findMany({
      where: {
        studentId, type: { in: ["LESSON", "MAKEUP"] }, status: { in: ["SCHEDULED", "COMPLETED"] },
        startAt: { gte: new Date(since.getTime() - 86_400_000), lte: now },
      },
      select: { startAt: true, googleEventId: true },
    }),
    profile ? studentGoogleClasses(profile.teacher.id, profile.teacher.userId, studentId, since) : Promise.resolve([]),
  ])
  const fromSite = new Set(events.map((e) => e.googleEventId).filter(Boolean))
  const classes = [
    ...events.map((e) => e.startAt),
    // Timed events only (an all-day entry is not a class), each counted once
    ...google.filter((g) => g.start.includes("T") && !fromSite.has(g.id)).map((g) => new Date(g.start)),
  ]
    .filter((at) => at.getTime() <= now.getTime() && day(at) >= sinceDay)
    .sort((a, b) => a.getTime() - b.getTime())

  const views = rows.map((p) => {
    const corrected = p.adjustments.reduce((s, a) => s + a.delta, 0)
    return {
      id: p.id, lessons: p.lessons, priceIls: p.priceIls, note: p.note,
      paidAt: p.paidAt.toISOString(), expiresAt: p.expiresAt?.toISOString() ?? null,
      paidDay: day(p.paidAt), lastDay: p.expiresAt ? day(p.expiresAt) : null,
      held: 0, corrected,
      adjustments: p.adjustments.map((a) => ({ id: a.id, delta: a.delta, reason: a.reason, createdAt: a.createdAt.toISOString() })),
    }
  })

  let uncovered = 0
  for (const at of classes) {
    const d = day(at)
    const pkg = views.find((v) => v.paidDay <= d && (!v.lastDay || d <= v.lastDay) && v.lessons - v.held - v.corrected > 0)
    if (pkg) pkg.held++
    else uncovered++
  }

  const today = day(now)
  const packages: PackageView[] = views.map((full) => {
    const { lastDay, ...v } = full
    delete (v as Partial<typeof full>).paidDay
    const left = Math.max(0, v.lessons - v.held - v.corrected)
    const state = left <= 0 ? "used" : lastDay && lastDay < today ? "expired" : "active"
    return { ...v, left, state }
  })
  const current = packages.find((p) => p.state === "active") ?? null
  return { packages, current, uncovered }
}

/** «до 15 марта 2027» */
export function packageEnds(expiresAt: string | null) {
  return expiresAt
    ? `до ${new Date(expiresAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: TZ })}`
    : "без срока"
}
