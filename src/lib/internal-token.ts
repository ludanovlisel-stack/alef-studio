import { createHmac, timingSafeEqual } from "crypto"

// Signs server-to-server calls (the course generation chain) with the app secret, so outsiders can't start them

export function internalToken(purpose: string) {
  const secret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET || ""
  return createHmac("sha256", secret).update(purpose).digest("hex")
}

export function checkInternalToken(purpose: string, token: string | null) {
  if (!token) return false
  const a = Buffer.from(internalToken(purpose))
  const b = Buffer.from(token)
  return a.length === b.length && timingSafeEqual(a, b)
}
