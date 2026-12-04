import { NextRequest, NextResponse } from "next/server"
import { db } from "@/server/db"
import { auth } from "@/auth"
import { CALENDAR_STATE_PREFIX, saveCalendarTokens } from "@/lib/google-calendar"

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const code = searchParams.get("code")
  const userId = searchParams.get("state")
  const error = searchParams.get("error")

  const baseUrl = process.env.NEXTAUTH_URL ?? "http://localhost:3000"

  // The Google Calendar connection comes back through this same registered URL
  if (userId?.startsWith(CALENDAR_STATE_PREFIX)) {
    const back = `${baseUrl}/teacher/calendar`
    const session = await auth()
    const calendarUser = userId.slice(CALENDAR_STATE_PREFIX.length)
    // Only the signed-in teacher may attach a calendar to her own account
    if (error || !code || session?.user?.id !== calendarUser || session.user.role !== "TEACHER") {
      return NextResponse.redirect(`${back}?google=denied`)
    }
    try {
      await saveCalendarTokens(calendarUser, code)
      return NextResponse.redirect(`${back}?google=connected`)
    } catch (e) {
      return NextResponse.redirect(`${back}?google=${e instanceof Error && e.message === "no_calendar_access" ? "no_access" : "failed"}`)
    }
  }

  if (error || !code || !userId) {
    return NextResponse.redirect(`${baseUrl}/teacher/settings/drive?error=access_denied`)
  }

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
    return NextResponse.redirect(`${baseUrl}/teacher/settings/drive?error=token_failed`)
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
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token ?? "",
      expiresAt: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
      scope: tokens.scope,
      email: userInfo.email,
      startPageToken: pageTokenData.startPageToken,
      isActive: true,
    },
    update: {
      accessToken: tokens.access_token,
      ...(tokens.refresh_token ? { refreshToken: tokens.refresh_token } : {}),
      expiresAt: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
      scope: tokens.scope,
      email: userInfo.email,
      ...(pageTokenData.startPageToken ? { startPageToken: pageTokenData.startPageToken } : {}),
      isActive: true,
    },
  })

  return NextResponse.redirect(`${baseUrl}/teacher/settings/drive?connected=1`)
}
