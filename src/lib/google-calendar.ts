import { db } from "@/server/db"
import { openToken, sealToken } from "@/lib/token-crypto"

// The teacher's Google Calendar, connected through the same Google OAuth client as Drive.
// The Drive callback URL is the one registered in Google Cloud, so the calendar flow reuses it
// and is told apart by the `state` (see oauth-state: one-time, kept in the browser's cookie).

const SCOPES = [
  "https://www.googleapis.com/auth/calendar.freebusy", // busy times only, never event details
  "https://www.googleapis.com/auth/calendar.events", // write the booked lessons
  "https://www.googleapis.com/auth/userinfo.email",
].join(" ")

const baseUrl = () => process.env.NEXTAUTH_URL ?? "http://localhost:3000"
export const oauthRedirectUri = () => `${baseUrl()}/api/drive/callback`

/** The Google sign-in address; `state` is a fresh one from newOAuthState("calendar") */
export function calendarAuthUrl(state: string) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth")
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID ?? "")
  url.searchParams.set("redirect_uri", oauthRedirectUri())
  url.searchParams.set("response_type", "code")
  url.searchParams.set("scope", SCOPES)
  url.searchParams.set("access_type", "offline")
  url.searchParams.set("prompt", "consent")
  url.searchParams.set("state", state)
  return url.toString()
}

/** Stores the tokens of a finished OAuth flow */
export async function saveCalendarTokens(userId: string, code: string) {
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: oauthRedirectUri(),
      grant_type: "authorization_code",
    }),
  })
  if (!tokenRes.ok) throw new Error("token_failed")
  const tokens = await tokenRes.json() as { access_token: string; refresh_token?: string; expires_in?: number; scope?: string }
  if (!tokens.scope?.includes("calendar")) throw new Error("no_calendar_access")

  const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  })
  const email = userRes.ok ? ((await userRes.json()) as { email?: string }).email : undefined
  const expiresAt = new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000)

  await db.googleCalendarConnection.upsert({
    where: { userId },
    create: { userId, accessToken: sealToken(tokens.access_token), refreshToken: sealToken(tokens.refresh_token ?? ""), expiresAt, email, isActive: true },
    update: {
      accessToken: sealToken(tokens.access_token),
      ...(tokens.refresh_token ? { refreshToken: sealToken(tokens.refresh_token) } : {}),
      expiresAt, email, isActive: true, lastError: null,
    },
  })
}

type Conn = NonNullable<Awaited<ReturnType<typeof db.googleCalendarConnection.findUnique>>>

async function accessToken(conn: Conn) {
  if (conn.expiresAt > new Date(Date.now() + 60_000)) return openToken(conn.accessToken)
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      refresh_token: openToken(conn.refreshToken),
      grant_type: "refresh_token",
    }),
  })
  if (!res.ok) {
    // A revoked or expired permission: the teacher has to connect again
    await db.googleCalendarConnection.update({
      where: { id: conn.id },
      data: { isActive: false, lastError: "Доступ к Google Календарю истёк — подключите его заново" },
    })
    throw new Error("calendar_reauth")
  }
  const tokens = await res.json() as { access_token: string; expires_in?: number }
  await db.googleCalendarConnection.update({
    where: { id: conn.id },
    data: { accessToken: sealToken(tokens.access_token), expiresAt: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000) },
  })
  return tokens.access_token
}

export async function getCalendarConnection(userId: string) {
  return db.googleCalendarConnection.findUnique({ where: { userId } })
}

async function googleFetch(conn: Conn, path: string, init?: RequestInit) {
  const token = await accessToken(conn)
  const res = await fetch(`https://www.googleapis.com/calendar/v3${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
  })
  if (!res.ok && res.status !== 404 && res.status !== 410) {
    const text = await res.text().catch(() => "")
    const message = text.includes("accessNotConfigured") || text.includes("has not been used")
      ? "В Google Cloud не включён Google Calendar API"
      : `Google Календарь ответил ошибкой ${res.status}`
    await db.googleCalendarConnection.update({ where: { id: conn.id }, data: { lastError: message } })
    throw new Error(message)
  }
  return res
}

/** Busy intervals of the teacher's calendar; only times, Google does not return what the events are */
export async function googleBusy(userId: string, from: Date, to: Date): Promise<Array<{ start: Date; end: Date }>> {
  const conn = await getCalendarConnection(userId)
  if (!conn?.isActive) return []
  const res = await googleFetch(conn, "/freeBusy", {
    method: "POST",
    body: JSON.stringify({ timeMin: from.toISOString(), timeMax: to.toISOString(), items: [{ id: conn.calendarId }] }),
  })
  const data = await res.json() as { calendars?: Record<string, { busy?: Array<{ start: string; end: string }> }> }
  const busy = Object.values(data.calendars ?? {}).flatMap((c) => c.busy ?? [])
  if (conn.lastError) await db.googleCalendarConnection.update({ where: { id: conn.id }, data: { lastError: null } })
  return busy.map((b) => ({ start: new Date(b.start), end: new Date(b.end) }))
}

/** Writes a lesson into the teacher's calendar; returns the Google event id, or null when not connected */
export async function createGoogleEvent(userId: string, ev: { title: string; description?: string; start: Date; end: Date }) {
  const conn = await getCalendarConnection(userId)
  if (!conn?.isActive) return null
  const res = await googleFetch(conn, `/calendars/${encodeURIComponent(conn.calendarId)}/events`, {
    method: "POST",
    body: JSON.stringify({
      summary: ev.title,
      description: ev.description,
      start: { dateTime: ev.start.toISOString() },
      end: { dateTime: ev.end.toISOString() },
      reminders: { useDefault: true },
    }),
  })
  return ((await res.json()) as { id?: string }).id ?? null
}

export async function deleteGoogleEvent(userId: string, googleEventId: string) {
  const conn = await getCalendarConnection(userId)
  if (!conn?.isActive) return
  await googleFetch(conn, `/calendars/${encodeURIComponent(conn.calendarId)}/events/${encodeURIComponent(googleEventId)}`, { method: "DELETE" })
}

export async function updateGoogleEvent(userId: string, googleEventId: string, ev: { title?: string; start?: Date; end?: Date }) {
  const conn = await getCalendarConnection(userId)
  if (!conn?.isActive) return
  await googleFetch(conn, `/calendars/${encodeURIComponent(conn.calendarId)}/events/${encodeURIComponent(googleEventId)}`, {
    method: "PATCH",
    body: JSON.stringify({
      ...(ev.title ? { summary: ev.title } : {}),
      ...(ev.start ? { start: { dateTime: ev.start.toISOString() } } : {}),
      ...(ev.end ? { end: { dateTime: ev.end.toISOString() } } : {}),
    }),
  })
}

export interface GoogleCalendarItem {
  id: string
  title: string
  start: string
  end: string
  meetLink: string | null
  /** Link to open the event in Google Calendar */
  htmlLink: string | null
  attendees: string[]
}

/** The teacher's own events for the site calendar (timed ones; all-day marks like holidays are left out) */
export async function listGoogleEvents(userId: string, from: Date, to: Date): Promise<GoogleCalendarItem[] | null> {
  const conn = await getCalendarConnection(userId)
  if (!conn?.isActive) return null
  const items: GoogleCalendarItem[] = []
  let pageToken: string | undefined
  do {
    const q = new URLSearchParams({
      singleEvents: "true", orderBy: "startTime", maxResults: "250",
      timeMin: from.toISOString(), timeMax: to.toISOString(),
      ...(pageToken ? { pageToken } : {}),
    })
    const res = await googleFetch(conn, `/calendars/${encodeURIComponent(conn.calendarId)}/events?${q}`)
    const data = await res.json() as {
      nextPageToken?: string
      items?: Array<{
        id: string; status?: string; summary?: string; htmlLink?: string; hangoutLink?: string; eventType?: string
        start?: { dateTime?: string }; end?: { dateTime?: string }
        attendees?: Array<{ email?: string; self?: boolean }>
      }>
    }
    for (const e of data.items ?? []) {
      // Google Tasks never come through here; "where I work" marks and birthdays do not make her busy
      if (e.status === "cancelled" || !e.start?.dateTime || !e.end?.dateTime) continue
      if (e.eventType === "workingLocation" || e.eventType === "birthday") continue
      items.push({
        id: e.id,
        title: e.summary?.trim() || "Без названия",
        start: e.start.dateTime,
        end: e.end.dateTime,
        meetLink: e.hangoutLink ?? null,
        htmlLink: e.htmlLink ?? null,
        attendees: (e.attendees ?? []).filter((a) => !a.self && a.email).map((a) => a.email!.toLowerCase()),
      })
    }
    pageToken = data.nextPageToken
  } while (pageToken && items.length < 1000)
  if (conn.lastError) await db.googleCalendarConnection.update({ where: { id: conn.id }, data: { lastError: null } })
  return items
}

/** A class rather than a personal appointment: a Meet link, or a word like «урок», «ученик», «שיעור» in the title */
const CLASS_WORDS = /урок|ученик|ученица|заняти|иврит|שיעור|lesson/i

export function isClassEvent(item: { title: string; meetLink?: string | null }) {
  return !!item.meetLink || CLASS_WORDS.test(item.title)
}

/**
 * Whose class a Google event is: the student whose email is among the guests,
 * or else the one whose first name is a word of the title of a class
 * (so «Лена парикмахер» is not taken for the student Лена). The same rule for the calendar and for opening lessons.
 */
export function eventStudent<T extends { firstName: string; email: string }>(
  item: { title: string; attendees: string[]; meetLink?: string | null }, students: T[],
): T | null {
  const byEmail = students.find((s) => item.attendees.includes(s.email.toLowerCase()))
  if (byEmail) return byEmail
  if (!isClassEvent(item)) return null
  const words = new Set(item.title.toLowerCase().split(/[^\p{L}]+/u))
  return students.find((s) => s.firstName.length > 2 && words.has(s.firstName.toLowerCase())) ?? null
}
