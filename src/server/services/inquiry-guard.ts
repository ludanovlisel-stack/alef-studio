import { db } from "@/server/db"

// The public trial-lesson form: a few requests an hour from one address, then a polite «write in the messenger».
// Counted in the database (every server instance sees it); only the address and the time are kept.

export const INQUIRIES_PER_HOUR = 5

/** The levels the form offers; an unknown value (an old cached page, a bot) is kept empty, the request still counts */
export const INQUIRY_LEVELS = ["zero", "alef", "bet", "gimel", "exam", "ребёнок (от 6 лет)"] as const

export function inquiryLevel(raw: string): string {
  return (INQUIRY_LEVELS as readonly string[]).includes(raw) ? raw : ""
}

export async function inquiryRateLimited(ip: string | null): Promise<boolean> {
  if (!ip) return false
  const n = await db.auditLog.count({
    where: { action: "INQUIRY", entity: "Inquiry", ip, createdAt: { gte: new Date(Date.now() - 3_600_000) } },
  })
  return n >= INQUIRIES_PER_HOUR
}

export async function recordInquiry(ip: string | null, inquiryId: string) {
  if (!ip) return
  await db.auditLog.create({ data: { action: "INQUIRY", entity: "Inquiry", entityId: inquiryId, ip } })
    .catch((e) => console.error("[inquiry] not counted", e instanceof Error ? e.message : e))
}
