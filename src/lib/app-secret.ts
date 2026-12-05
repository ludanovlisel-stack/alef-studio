// The app's signing secret. There is no fallback: without it tokens could be forged with a known value,
// so signing and checking stop with an error instead. A short secret still works but is reported in the logs.

const RECOMMENDED_LENGTH = 32
let warned = false

export function appSecret(): string {
  const secret = (process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET || "").trim()
  if (!secret) throw new Error("NEXTAUTH_SECRET is not set")
  if (secret.length < RECOMMENDED_LENGTH && !warned) {
    warned = true
    console.warn(`[security] NEXTAUTH_SECRET is shorter than ${RECOMMENDED_LENGTH} characters — replace it with a long random one`)
  }
  return secret
}
