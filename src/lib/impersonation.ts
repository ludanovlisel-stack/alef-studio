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

// The tester's cabinet switch: a separate kind of token, so the teacher's student-only one stays as it was
export async function signTesterSwitchToken(userId: string): Promise<string> {
  return new SignJWT({ type: "tester-switch" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("2m")
    .sign(getSecret())
}

export async function verifyTesterSwitchToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret())
    if (payload.type !== "tester-switch" || typeof payload.sub !== "string") return null
    return payload.sub
  } catch {
    return null
  }
}
