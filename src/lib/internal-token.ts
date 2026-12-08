import { createHmac, timingSafeEqual } from "crypto"
import { appSecret } from "@/lib/app-secret"

// Signs server-to-server calls (the course generation chain) with the app secret, so outsiders can't start them.
// A token is good for TOKEN_TTL_MS: each link of the chain signs a fresh one for the next call.

const TOKEN_TTL_MS = 10 * 60 * 1000

const sign = (purpose: string, issuedAt: number) =>
  createHmac("sha256", appSecret()).update(`${purpose}:${issuedAt}`).digest("hex")

export function internalToken(purpose: string, now = Date.now()) {
  return `${now}.${sign(purpose, now)}`
}

export function checkInternalToken(purpose: string, token: string | null, now = Date.now()) {
  if (!token) return false
  const dot = token.indexOf(".")
  const issuedAt = Number(token.slice(0, dot))
  if (dot < 1 || !Number.isSafeInteger(issuedAt)) return false
  if (issuedAt > now + 60_000 || now - issuedAt > TOKEN_TTL_MS) return false
  let expected: string
  try { expected = sign(purpose, issuedAt) } catch { return false }
  const a = Buffer.from(expected)
  const b = Buffer.from(token.slice(dot + 1))
  return a.length === b.length && timingSafeEqual(a, b)
}
