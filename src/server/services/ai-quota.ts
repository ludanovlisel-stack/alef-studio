import { auth } from "@/auth"
import { db } from "@/server/db"
import { isDemoTeacherUser } from "@/server/services/demo"

// A daily cap on the paid AI buttons of the teacher's cabinet, so a stolen sign-in or the test cabinet
// can't run up the Anthropic / OpenAI bill. One press of a button is one unit; a course counts one per lesson.
// The counters live in MarketingAiUsage (provider «<kind>:<userId>», one row per Israel day); spendDaily
// also caps students' paid speech recognition, writing grading and uploads.

export const TEACHER_AI_DAILY = 100
export const DEMO_AI_DAILY = 20

export const aiLimitMessage = (limit: number) =>
  `Дневной лимит ИИ исчерпан (${limit} запросов в день). Попробуйте завтра.`

const israelDay = (d = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).format(d)

/**
 * A daily counter: adds `units` to «<kind>:<userId>» for today (Israel day). True when they fit in `limit`;
 * when they don't, nothing is counted and the answer is false.
 */
export async function spendDaily(kind: string, userId: string, limit: number, units = 1): Promise<boolean> {
  const n = Math.max(1, Math.floor(units))
  const key = { provider: `${kind}:${userId}`, day: israelDay() }
  const row = await db.marketingAiUsage.upsert({
    where: { provider_day: key },
    create: { ...key, requests: n },
    update: { requests: { increment: n } },
  })
  if (row.requests > limit) {
    await db.marketingAiUsage.update({ where: { id: row.id }, data: { requests: { decrement: n } } })
    return false
  }
  return true
}

/** Counts `units` AI presses for this user today; an error message when they don't fit in today's limit, else null */
export async function spendAiFor(userId: string, units = 1): Promise<string | null> {
  const limit = (await isDemoTeacherUser(userId)) ? DEMO_AI_DAILY : TEACHER_AI_DAILY
  return (await spendDaily("teacher-ai", userId, limit, units)) ? null : aiLimitMessage(limit)
}

/** The same for the signed-in user; without a sign-in nothing is spent (the caller's own check refuses) */
export async function spendAi(units = 1): Promise<string | null> {
  const session = await auth()
  return session?.user?.id ? spendAiFor(session.user.id, units) : null
}
