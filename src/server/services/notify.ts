import { contactMethodLabel } from "@/lib/inquiry-contact"
import { db } from "@/server/db"
import { getBotToken, telegramApi } from "@/lib/telegram"

// Notifications from the site to a user's own Telegram, through the site's bot.
// A user links their chat once (settings → «Подключить Telegram»); each kind can be turned off.

export type NotifyKind = "messages" | "homework" | "bookings" | "reminders"

const PREF: Record<NotifyKind, "notifyMessages" | "notifyHomework" | "notifyBookings" | "notifyReminders"> = {
  messages: "notifyMessages",
  homework: "notifyHomework",
  bookings: "notifyBookings",
  reminders: "notifyReminders",
}

export const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/** The site's own address, for the «Открыть на сайте» button */
export function siteUrl(path = "") {
  const base = (process.env.NEXTAUTH_URL ?? "https://www.studiolexivrit.com").replace(/\/$/, "")
  return `${base}${path}`
}

let botName: string | null = null
/** The bot's @username, for the t.me link */
export async function botUsername(): Promise<string | null> {
  if (botName) return botName
  const token = getBotToken()
  if (!token) return null
  const me = await telegramApi<{ username?: string }>(token, "getMe")
  botName = me.username ?? null
  return botName
}

/** Send one message to a linked chat; the text is HTML (escape user input with escapeHtml) */
export async function sendTelegram(chatId: string, html: string, link?: { label: string; path: string }) {
  const token = getBotToken()
  if (!token) return false
  await telegramApi(token, "sendMessage", {
    chat_id: chatId,
    text: html,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(link ? { reply_markup: { inline_keyboard: [[{ text: link.label, url: siteUrl(link.path) }]] } } : {}),
  })
  return true
}

/**
 * Tell a user about something on the site, if they linked Telegram and want this kind.
 * Never throws: a notification must not break what the user was doing.
 */
export async function notifyUser(
  userId: string, kind: NotifyKind, html: string, link?: { label: string; path: string },
  /** Instead of the one site button: rows of buttons with any links (e.g. WhatsApp chats) */
  buttons?: Array<Array<{ text: string; url: string }>>,
) {
  try {
    const tg = await db.telegramLink.findUnique({ where: { userId } })
    if (!tg?.chatId || !tg[PREF[kind]]) return
    if (buttons?.length) {
      const token = getBotToken()
      if (token) await telegramApi(token, "sendMessage", {
        chat_id: tg.chatId, text: html, parse_mode: "HTML", disable_web_page_preview: true,
        reply_markup: { inline_keyboard: buttons },
      })
    } else await sendTelegram(tg.chatId, html, link)
  } catch (e) {
    const msg = String(e)
    // The user blocked the bot or deleted the chat: stop trying until they link it again
    if (/blocked|chat not found|deactivated/i.test(msg)) {
      await db.telegramLink.update({ where: { userId }, data: { chatId: null, linkedAt: null } }).catch(() => {})
    }
    console.error("[notify]", kind, msg)
  }
}

/** The teacher of a student, as the user to notify */
export async function teacherUserIdOf(studentId: string) {
  const s = await db.studentProfile.findUnique({ where: { id: studentId }, select: { firstName: true, lastName: true, userId: true, teacher: { select: { userId: true } } } })
  return s ? { teacherUserId: s.teacher.userId, studentUserId: s.userId, studentName: `${s.firstName} ${s.lastName}`.trim() } : null
}

/** Short quote of a user's text for a notification */
export const quote = (text: string, max = 300) => escapeHtml(text.length > max ? `${text.slice(0, max)}…` : text)

/** Tell every teacher (in practice, the one) about something that belongs to no student yet, such as a new request */
export async function notifyTeachers(kind: NotifyKind, html: string, link?: { label: string; path: string }) {
  const teachers = await db.user.findMany({ where: { role: "TEACHER", teacherProfile: { isDemo: false } }, select: { id: true } })
  await Promise.all(teachers.map((t) => notifyUser(t.id, kind, html, link)))
}

/** A request for a free trial lesson from the site's form, as a Telegram message */
/** The mark of a translation order in Inquiry.message (the trial-lesson form puts the level there) */
export const TRANSLATION_MESSAGE = "Заказ перевода"

export function inquiryMessage(i: { name: string; email: string | null; phone: string | null; contactMethod?: string | null; message: string | null; goals: string | null }) {
  const via = contactMethodLabel(i.contactMethod)
  return [
    i.message === TRANSLATION_MESSAGE ? `🆕 <b>Заявка на перевод</b>` : `🆕 <b>Заявка на пробный урок</b>`,
    `Имя: ${quote(i.name, 100)}`,
    i.email ? `Почта: ${quote(i.email, 100)}` : null,
    i.phone ? `${via && via !== "Email" ? `Связаться: ${via}` : "Телефон"}: ${quote(i.phone, 60)}` : null,
    i.message && i.message !== TRANSLATION_MESSAGE ? quote(i.message, 200) : null,
    i.goals ? `${i.message === TRANSLATION_MESSAGE ? "Что перевести" : "Цели"}: ${quote(i.goals, 400)}` : null,
  ].filter(Boolean).join("\n")
}
