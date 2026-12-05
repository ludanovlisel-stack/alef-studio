import { randomBytes, timingSafeEqual } from "crypto"

// The Google sign-in round trip (Drive and Calendar) carries a one-time random `state`.
// The same value is kept in an http-only cookie of the teacher's browser for 10 minutes;
// the callback accepts the answer only when both match, and then forgets the cookie.
// So a link made by someone else (with their own Google account) cannot be attached to the teacher's cabinet.

export const OAUTH_STATE_COOKIE = "lx_google_oauth_state"
export type OAuthKind = "drive" | "calendar"

export function newOAuthState(kind: OAuthKind): string {
  return `${kind}:${randomBytes(32).toString("hex")}`
}

export const oauthStateCookie = (state: string) => ({
  name: OAUTH_STATE_COOKIE,
  value: state,
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/api/drive/callback",
  maxAge: 600,
})

/** Which flow the answer belongs to, when its state matches the browser's cookie; null otherwise */
export function checkOAuthState(state: string | null | undefined, cookie: string | null | undefined): OAuthKind | null {
  if (!state || !cookie) return null
  const a = Buffer.from(state)
  const b = Buffer.from(cookie)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  const kind = state.split(":")[0]
  return kind === "drive" || kind === "calendar" ? kind : null
}
