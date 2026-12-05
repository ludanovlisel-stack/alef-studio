import { createHash } from "crypto"
import { db } from "@/server/db"

// Guessing passwords: failed sign-ins are counted in the database (so every server instance sees them).
// After too many failures for one email, or from one address, sign-in waits until the window passes.
// The email is kept only as a hash: the log does not collect addresses.

export const LOGIN_WINDOW_MS = 15 * 60_000
export const MAX_FAILS_PER_EMAIL = 8
export const MAX_FAILS_PER_IP = 30
const ACTION = "LOGIN_FAILED"

export const emailKey = (email: string) => createHash("sha256").update(email.trim().toLowerCase()).digest("hex")

/** The address the request came from (Vercel puts the visitor first in x-forwarded-for) */
export function requestIp(req: Request | undefined): string | null {
  const fwd = req?.headers?.get?.("x-forwarded-for")
  return fwd?.split(",")[0]?.trim() || req?.headers?.get?.("x-real-ip") || null
}

/** Pure rule, tested on its own: is sign-in paused for these counts? */
export function loginBlocked(failsForEmail: number, failsForIp: number) {
  return failsForEmail >= MAX_FAILS_PER_EMAIL || failsForIp >= MAX_FAILS_PER_IP
}

export async function tooManyLoginFailures(email: string, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - LOGIN_WINDOW_MS)
  const [byEmail, byIp] = await Promise.all([
    db.auditLog.count({ where: { action: ACTION, entity: "Login", entityId: emailKey(email), createdAt: { gte: since } } }),
    ip ? db.auditLog.count({ where: { action: ACTION, entity: "Login", ip, createdAt: { gte: since } } }) : Promise.resolve(0),
  ])
  return loginBlocked(byEmail, byIp)
}

export async function recordLoginFailure(email: string, ip: string | null, userAgent: string | null) {
  await db.auditLog.create({
    data: { action: ACTION, entity: "Login", entityId: emailKey(email), ip, userAgent: userAgent?.slice(0, 500) ?? null },
  }).catch((e) => console.error("[login] failure not recorded", e instanceof Error ? e.message : e))
}
