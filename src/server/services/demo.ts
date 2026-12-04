import { auth } from "@/auth"
import { db } from "@/server/db"

// The test cabinet ("демо-кабинет") lets a tester check the whole teacher side without touching real data:
// it sees only its own test students, and anything shared with real students stays read-only for it.

export const DEMO_READONLY_ERROR = "В демо-кабинете это нельзя менять: эти материалы видят настоящие ученики."

/** Is the signed-in user the test teacher? */
export async function isDemoTeacherUser(userId: string | undefined | null) {
  if (!userId) return false
  const t = await db.teacherProfile.findUnique({ where: { userId }, select: { isDemo: true } })
  return !!t?.isDemo
}

/** For actions on content shared with real students: an error message when the test teacher calls them, else null */
export async function demoBlocked(): Promise<string | null> {
  const session = await auth()
  return (await isDemoTeacherUser(session?.user?.id)) ? DEMO_READONLY_ERROR : null
}

/** The signed-in teacher's profile id, to keep student queries to their own students */
export async function currentTeacherId(): Promise<string | null> {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return null
  const t = await db.teacherProfile.findUnique({ where: { userId: session.user.id }, select: { id: true } })
  return t?.id ?? null
}
