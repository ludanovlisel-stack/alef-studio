import { createHmac, timingSafeEqual } from "crypto"
import { appSecret } from "@/lib/app-secret"

// Signs server-to-server calls (the course generation chain) with the app secret, so outsiders can't start them

export function internalToken(purpose: string) {
  return createHmac("sha256", appSecret()).update(purpose).digest("hex")
}

export function checkInternalToken(purpose: string, token: string | null) {
  if (!token) return false
  let expected: string
  try { expected = internalToken(purpose) } catch { return false }
  const a = Buffer.from(expected)
  const b = Buffer.from(token)
  return a.length === b.length && timingSafeEqual(a, b)
}
