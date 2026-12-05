import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { newOAuthState, oauthStateCookie } from "@/lib/oauth-state"

const SCOPES = [
  "https://www.googleapis.com/auth/drive.readonly",
  "https://www.googleapis.com/auth/userinfo.email",
].join(" ")

export async function GET(_req: NextRequest) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") {
    return NextResponse.redirect(new URL("/login", process.env.NEXTAUTH_URL))
  }

  const clientId = process.env.GOOGLE_CLIENT_ID
  if (!clientId) {
    return NextResponse.json({ error: "Google OAuth not configured" }, { status: 503 })
  }

  const redirectUri = `${process.env.NEXTAUTH_URL}/api/drive/callback`

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth")
  url.searchParams.set("client_id", clientId)
  url.searchParams.set("redirect_uri", redirectUri)
  url.searchParams.set("response_type", "code")
  url.searchParams.set("scope", SCOPES)
  url.searchParams.set("access_type", "offline")
  url.searchParams.set("prompt", "consent")
  const state = newOAuthState("drive")
  url.searchParams.set("state", state)

  const res = NextResponse.redirect(url)
  res.cookies.set(oauthStateCookie(state))
  return res
}
