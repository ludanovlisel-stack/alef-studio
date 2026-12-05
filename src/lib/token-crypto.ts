import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto"
import { appSecret } from "@/lib/app-secret"

// Google access and refresh tokens are kept in the database encrypted (AES-256-GCM), with a key made from the app secret.
// Tokens saved before this change are plain text: they are still read, and are encrypted the next time they are saved.
// If the app secret is ever changed, the teacher simply connects Google again.

const PREFIX = "enc:v1:"

function key() {
  return createHash("sha256").update(`google-tokens:${appSecret()}`).digest()
}

export function sealToken(plain: string): string {
  if (!plain) return plain
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", key(), iv)
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()])
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64")
}

export function openToken(stored: string): string {
  if (!stored || !stored.startsWith(PREFIX)) return stored
  const raw = Buffer.from(stored.slice(PREFIX.length), "base64")
  const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12))
  decipher.setAuthTag(raw.subarray(12, 28))
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8")
}
