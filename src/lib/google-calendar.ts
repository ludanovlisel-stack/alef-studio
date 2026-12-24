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
    // A revoked or expired permission: the teacher has to connect again. She is told at once in Telegram:
    // until she reconnects, lessons booked on the site do not reach her calendar (they are added after she does)
    await db.googleCalendarConnection.update({
      where: { id: conn.id },
      data: { isActive: false, lastError: "Доступ к Google Календарю истёк — подключите его заново" },
    })
    if (conn.isActive) {
      const { notifyUser } = await import("@/server/services/notify")
      await notifyUser(conn.userId, "bookings",
        "⚠️ Сайт потерял доступ к вашему Google Календарю, и новые записи учеников туда пока не попадают.\n" +
        "Откройте «Календарь» на сайте и нажмите «Подключить заново» — уже записанные уроки добавятся сами.",
        { label: "Календарь", path: "/teacher/calendar" })
    }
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
  const id = ((await res.json().catch(() => ({}))) as { id?: string }).id
  // Google answered without an event (a calendar not found): an error, so the lesson is tried again later
  if (!id) throw new Error(`Google Календарь не создал событие (${res.status})`)
  return id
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
 * (so «Лена парикмахер» is not taken for the student Лена). The same rule for the calendar, opening lessons,
 * reminders and lesson packages.
 * Two students with the same first name (24.12.2026: two Ксении, one was charged for the other's classes) are told
 * apart by the last name or its first letter in the title («Ксения Иванова», «Ксения И.»); a title with the first
 * name alone is nobody's, rather than the wrong student's.
 */
export function eventStudent<T extends { firstName: string; email: string; lastName?: string | null }>(
  item: { title: string; attendees: string[]; meetLink?: string | null }, students: T[],
): T | null {
  const byEmail = students.find((s) => item.attendees.includes(s.email.toLowerCase()))
  if (byEmail) return byEmail
  if (!isClassEvent(item)) return null
  // Classes the school she works at puts into her calendar («!!Урок иврита - Имя Фамилия, возраст, класс»)
  // are the school's pupils, not her students on the site: never matched by name (24.12.2026)
  if (item.title.trimStart().startsWith("!!")) return null
  const raw = item.title.split(/[^\p{L}]+/u).filter(Boolean)
  const words = new Set(raw.map((w) => w.toLowerCase()))
  const last = (s: T) => (s.lastName ?? "").trim().toLowerCase()
  // «Ксения Другова» is another Ксения: a capitalised word right after the first name that is not her last name
  // (or its first letter) means someone else of the same name
  const otherSurname = (s: T) => {
    const i = raw.findIndex((w) => w.toLowerCase() === s.firstName.toLowerCase())
    const next = raw[i + 1]
    if (i < 0 || !next || next.length < 2 || next[0] !== next[0].toUpperCase() || next[0] === next[0].toLowerCase()) return false
    const n = next.toLowerCase()
    return n !== last(s) && !CLASS_WORDS.test(next)
  }
  const named = students.filter((s) => s.firstName.length > 2 && words.has(s.firstName.toLowerCase()) && !otherSurname(s))
  if (named.length <= 1) return named[0] ?? null
  const byLast = named.filter((s) => last(s).length > 1 && words.has(last(s)))
  if (byLast.length === 1) return byLast[0]
  const byInitial = named.filter((s) => last(s) && words.has(last(s)[0]))
  return byInitial.length === 1 ? byInitial[0] : null
}

/**
 * Lessons booked on the site that did not reach the teacher's Google Calendar (it was disconnected, or Google did
 * not answer at that moment) are added later, from the cron every 5 minutes. A lesson she already put into Google
 * herself (the same start, the student among the guests or named in the title) is only linked, not doubled.
 * Only the students' own bookings: lessons she adds on the site go to Google when she adds them.
 */
export async function syncBookingsToGoogle(now = new Date()) {
  const pending = await db.calendarEvent.findMany({
    where: {
      status: "SCHEDULED", googleEventId: null, startAt: { gt: now },
      studentNote: { startsWith: "Записал" },
      // a fresh booking is still being written by bookLesson itself
      createdAt: { lt: new Date(now.getTime() - 2 * 60_000) },
    },
    orderBy: { startAt: "asc" },
    take: 20,
    select: {
      id: true, startAt: true, endAt: true,
      student: { select: { firstName: true, lastName: true, user: { select: { email: true } }, teacher: { select: { userId: true } } } },
    },
  })
  let added = 0
  let linked = 0
  const byTeacher = new Map<string, typeof pending>()
  for (const e of pending) byTeacher.set(e.student.teacher.userId, [...(byTeacher.get(e.student.teacher.userId) ?? []), e])
  for (const [teacherUserId, events] of byTeacher) {
    const conn = await getCalendarConnection(teacherUserId)
    if (!conn?.isActive) continue
    try {
      const from = events[0].startAt
      const to = new Date(Math.max(...events.map((e) => e.endAt.getTime())))
      const existing = (await listGoogleEvents(teacherUserId, from, to)) ?? []
      for (const e of events) {
        const name = `${e.student.firstName} ${e.student.lastName}`.trim()
        const same = existing.find((g) => new Date(g.start).getTime() === e.startAt.getTime()
          && eventStudent(g, [{ firstName: e.student.firstName, email: e.student.user.email }]))
        const googleEventId = same?.id ?? await createGoogleEvent(teacherUserId, {
          title: `Урок: ${name}`, description: "Ученик записался через сайт «Алеф»", start: e.startAt, end: e.endAt,
        })
        if (!googleEventId) continue
        await db.calendarEvent.update({ where: { id: e.id }, data: { googleEventId } })
        if (same) linked++
        else added++
      }
    } catch (err) {
      console.error("[calendar sync]", String(err).slice(0, 200))
    }
  }
  return { added, linked }
}
