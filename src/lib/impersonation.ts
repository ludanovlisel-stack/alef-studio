import { SignJWT, jwtVerify } from "jose"

function getSecret() {
  return new TextEncoder().encode(process.env.NEXTAUTH_SECRET ?? "fallback-dev-secret")
}

export async function signImpersonationToken(userId: string): Promise<string> {
  return new SignJWT({ type: "impersonate" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(getSecret())
}

export async function verifyImpersonationToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret())
    if (payload.type !== "impersonate" || typeof payload.sub !== "string") return null
    return payload.sub
  } catch {
    return null
  }
}
