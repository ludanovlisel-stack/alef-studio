import { NextRequest, NextResponse } from "next/server"
import { db } from "@/server/db"
import { sealToken } from "@/lib/token-crypto"
import { auth } from "@/auth"
import { saveCalendarTokens } from "@/lib/google-calendar"
import { OAUTH_STATE_COOKIE, checkOAuthState } from "@/lib/oauth-state"

/** A redirect that also forgets the one-time state cookie */
function go(url: string) {
  const res = NextResponse.redirect(url)
  res.cookies.set({ name: OAUTH_STATE_COOKIE, value: "", path: "/api/drive/callback", maxAge: 0 })
  return res
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const code = searchParams.get("code")
  const error = searchParams.get("error")

  const baseUrl = process.env.NEXTAUTH_URL ?? "http://localhost:3000"

  // The answer counts only for the browser that started the sign-in (one-time state in its cookie),
  // and the connection is saved for the teacher signed in there — never for an id taken from the address
  const kind = checkOAuthState(searchParams.get("state"), req.cookies.get(OAUTH_STATE_COOKIE)?.value)
  const session = await auth()
  const teacherId = session?.user?.role === "TEACHER" ? session.user.id : null

  // The Google Calendar connection comes back through this same registered URL
  if (kind === "calendar") {
    const back = `${baseUrl}/teacher/calendar`
    if (error || !code || !teacherId) return go(`${back}?google=denied`)
    try {
      await saveCalendarTokens(teacherId, code)
      return go(`${back}?google=connected`)
    } catch (e) {
      return go(`${back}?google=${e instanceof Error && e.message === "no_calendar_access" ? "no_access" : "failed"}`)
    }
  }

  if (kind !== "drive" || error || !code || !teacherId) {
    return go(`${baseUrl}/teacher/settings/drive?error=access_denied`)
  }
  const userId = teacherId

  const clientId = process.env.GOOGLE_CLIENT_ID!
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET!
  const redirectUri = `${baseUrl}/api/drive/callback`

  // Exchange code for tokens
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  })

  if (!tokenRes.ok) {
    return go(`${baseUrl}/teacher/settings/drive?error=token_failed`)
  }

  const tokens = await tokenRes.json()

  // Get user email
  const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  })
  const userInfo = userRes.ok ? await userRes.json() : {}

  // Get start page token for change tracking
  const pageTokenRes = await fetch(
    "https://www.googleapis.com/drive/v3/changes/startPageToken",
    { headers: { Authorization: `Bearer ${tokens.access_token}` } }
  )
  const pageTokenData = pageTokenRes.ok ? await pageTokenRes.json() : {}

  await db.driveConnection.upsert({
    where: { userId },
    create: {
      userId,
      accessToken: sealToken(tokens.access_token),
      refreshToken: sealToken(tokens.refresh_token ?? ""),
      expiresAt: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
      scope: tokens.scope,
      email: userInfo.email,
      startPageToken: pageTokenData.startPageToken,
      isActive: true,
    },
    update: {
      accessToken: sealToken(tokens.access_token),
      ...(tokens.refresh_token ? { refreshToken: sealToken(tokens.refresh_token) } : {}),
      expiresAt: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
      scope: tokens.scope,
      email: userInfo.email,
      ...(pageTokenData.startPageToken ? { startPageToken: pageTokenData.startPageToken } : {}),
      isActive: true,
    },
  })

  return go(`${baseUrl}/teacher/settings/drive?connected=1`)
}
