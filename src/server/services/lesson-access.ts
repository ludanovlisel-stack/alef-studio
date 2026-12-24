import { unstable_cache } from "next/cache"
import { db } from "@/server/db"
import { eventStudent, listGoogleEvents } from "@/lib/google-calendar"

// Lessons open for a student one by one, on the days of the classes: every class in the calendar
// (booked by the student or added by the teacher) opens the next lesson of their programme on its day.
// Classes in the teacher's Google Calendar count too, when the student is recognised in them
// (their email among the guests, or their first name in the title).
// A class opens only a lesson that was already in the programme on its day (assigned, or in the course the student
// was enrolled in): classes from before the teacher assigned a lesson do not open it (fixed 20.12.2026 — a student
// with many earlier classes saw every newly assigned lesson open at once).
// Lessons the teacher went through with the student in class, out of order («Прошли на уроке», 21.12.2026), open at once
// for repeating; the class on that day does not open another lesson, and the queue goes on past them.
// The first lesson is open from the start; a lesson once started or passed stays open, so it can be redone.
// The tester's made-up students (demo cabinet) have every lesson open, so the whole site can be checked.

const TZ = "Asia/Jerusalem"
const day = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" })

export interface LessonAccess {
  /** The student's lessons in programme order: the course first, then lessons assigned outside it */
  order: string[]
  open: Set<string>
  /** The next class that will open a lesson, if one is booked */
  nextOpening: Date | null
  /** Lessons gone through in class, with the day */
  covered: Map<string, Date>
}

export async function studentLessonAccess(studentId: string): Promise<LessonAccess> {
  const now = new Date()
  const today = day.format(now)
  const [profile, events] = await Promise.all([
    db.studentProfile.findUnique({
      where: { id: studentId },
      select: {
        createdAt: true,
        teacher: { select: { id: true, isDemo: true, userId: true } },
        enrollments: {
          where: { isActive: true, course: { deletedAt: null } },
          orderBy: { enrolledAt: "desc" },
          take: 1,
          select: {
            enrolledAt: true,
            course: {
              select: {
                lessons: {
                  where: { lesson: { deletedAt: null, status: "PUBLISHED" } },
                  orderBy: { position: "asc" },
                  select: { lessonId: true },
                },
              },
            },
          },
        },
        // Removed lessons (SKIPPED) are read too: a course lesson the teacher took away leaves the programme
        lessonAssignments: {
          orderBy: [{ position: "asc" }, { assignedAt: "asc" }],
          select: { lessonId: true, status: true, assignedAt: true, coveredAt: true, lesson: { select: { status: true, deletedAt: true } } },
        },
      },
    }),
    db.calendarEvent.findMany({
      where: { studentId, type: { in: ["LESSON", "MAKEUP"] }, status: { in: ["SCHEDULED", "COMPLETED"] } },
      orderBy: { startAt: "asc" },
      select: { startAt: true, lessonId: true, googleEventId: true },
    }),
  ])
  if (!profile) return { order: [], open: new Set(), nextOpening: null, covered: new Map() }

  const removed = new Set(profile.lessonAssignments.filter((a) => a.status === "SKIPPED").map((a) => a.lessonId))
  // Only lessons the student can see take a place in the queue: a draft, archived or deleted lesson
  // that is still assigned would otherwise use up the opening a class gives (audit 12.12.2026, B-01)
  const assigned = profile.lessonAssignments.filter(
    (a) => a.status !== "SKIPPED" && a.lesson.status === "PUBLISHED" && a.lesson.deletedAt === null,
  )
  const course = (profile.enrollments[0]?.course.lessons.map((l) => l.lessonId) ?? []).filter((id) => !removed.has(id))
  const order = [...new Set([...course, ...assigned.map((a) => a.lessonId)])]
  const covered = new Map(assigned.flatMap((a) => (a.coveredAt ? [[a.lessonId, a.coveredAt] as const] : [])))

  if (profile.teacher?.isDemo) return { order, open: new Set(order), nextOpening: null, covered }

  // The site's classes and this student's classes from Google Calendar, without counting one twice
  const fromSite = new Set(events.map((e) => e.googleEventId).filter(Boolean))
  const google = (await studentGoogleClasses(profile.teacher.id, profile.teacher.userId, studentId, profile.createdAt))
    .filter((g) => !fromSite.has(g.id))
  const classes = [
    ...events.map((e) => ({ at: e.startAt, lessonId: e.lessonId })),
    ...google.map((g) => ({ at: new Date(g.start), lessonId: null })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime())

  const arrived = classes.filter((e) => day.format(e.at) <= today)
  // A class spent on lessons gone through out of order does not move the queue on
  const coveredDays = new Set([...covered.values()].map((d) => day.format(d)))
  const queue = order.filter((id) => !covered.has(id))

  // The day each lesson entered the programme: the enrolment day for course lessons, the assignment day otherwise
  const since = new Map<string, string>()
  const enrolledDay = profile.enrollments[0] ? day.format(profile.enrollments[0].enrolledAt) : null
  if (enrolledDay) for (const id of course) since.set(id, enrolledDay)
  for (const a of assigned) {
    const d = day.format(a.assignedAt)
    const was = since.get(a.lessonId)
    if (!was || d < was) since.set(a.lessonId, d)
  }
  // Class by class: the k-th class is the lesson of the k-th lesson, if that lesson was given by then
  let reached = 0
  for (const c of arrived) {
    const next = queue[reached]
    if (!next) break
    if (coveredDays.has(day.format(c.at))) continue
    if ((since.get(next) ?? "") <= day.format(c.at)) reached++
  }
  const open = new Set([...queue.slice(0, Math.max(1, reached)), ...covered.keys()])
  for (const a of assigned) if (a.status === "IN_PROGRESS" || a.status === "COMPLETED") open.add(a.lessonId)
  for (const e of arrived) if (e.lessonId) open.add(e.lessonId)

  const nextOpening = classes.find((e) => day.format(e.at) > today)?.at ?? null
  return { order, open, nextOpening, covered }
}

/** «Прошли на уроке 21 декабря — повторите» for a lesson gone through in class */
export function coveredLabel(access: LessonAccess, lessonId: string) {
  const d = access.covered.get(lessonId)
  return d ? `Прошли на уроке ${d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: TZ })} — повторите` : null
}

/** «Откроется 12 декабря» for a closed lesson */
export function opensLabel(nextOpening: Date | null) {
  return nextOpening
    ? `Откроется ${nextOpening.toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: TZ })}`
    : "Откроется в день занятия"
}

/** What a closed lesson says: the nearest one gets the date of the next class */
export function closedLabel(access: LessonAccess, lessonId: string) {
  const nearest = access.order.find((id) => !access.open.has(id))
  return lessonId === nearest ? opensLabel(access.nextOpening) : "Откроется в день занятия"
}

/** The teacher's Google events for a few minutes, so pages do not ask Google on every click */
const cachedGoogleEvents = unstable_cache(
  async (teacherUserId: string, fromDay: string) => {
    const from = new Date(`${fromDay}T00:00:00Z`)
    const to = new Date(Date.now() + 90 * 86_400_000)
    return listGoogleEvents(teacherUserId, from, to)
  },
  ["lesson-access-google"],
  { revalidate: 300 },
)

/** This student's classes in the teacher's Google Calendar since they joined; none if Google is not connected or fails */
export async function studentGoogleClasses(teacherId: string, teacherUserId: string, studentId: string, since: Date) {
  try {
    // From the start of the month the student joined: one cached list serves the students of that month
    const fromDay = `${since.toISOString().slice(0, 7)}-01`
    const items = await cachedGoogleEvents(teacherUserId, fromDay)
    if (!items?.length) return []
    const students = (await db.studentProfile.findMany({
      where: { teacherId, user: { deletedAt: null } },
      orderBy: { createdAt: "asc" },
      select: { id: true, firstName: true, lastName: true, user: { select: { email: true } } },
    })).map((s) => ({ id: s.id, firstName: s.firstName, lastName: s.lastName, email: s.user.email }))
    return items.filter((i) => eventStudent(i, students)?.id === studentId)
  } catch (e) {
    console.error("[lesson-access] google", e)
    return []
  }
}
