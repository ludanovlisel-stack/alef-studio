"use server"

import { randomBytes } from "crypto"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { getBotToken } from "@/lib/telegram"
import { botUsername, sendTelegram, type NotifyKind } from "@/server/services/notify"

// Settings → Telegram notifications, for teachers and students alike

const PREF = {
  messages: "notifyMessages",
  homework: "notifyHomework",
  bookings: "notifyBookings",
  reminders: "notifyReminders",
} as const

async function me() {
  const session = await auth()
  return session?.user && (session.user.role === "TEACHER" || session.user.role === "STUDENT") ? session.user : null
}

export async function getTelegramStatus() {
  const user = await me()
  if (!user) return null
  const tg = await db.telegramLink.findUnique({ where: { userId: user.id } })
  return {
    available: !!getBotToken(),
    linked: !!tg?.chatId,
    username: tg?.username ?? null,
    prefs: {
      messages: tg?.notifyMessages ?? true,
      homework: tg?.notifyHomework ?? true,
      bookings: tg?.notifyBookings ?? true,
      reminders: tg?.notifyReminders ?? true,
    },
  }
}

/** A one-time t.me link: opening it and pressing Start ties the user's Telegram chat to the site */
export async function startTelegramLink() {
  const user = await me()
  if (!user) return { success: false as const, error: "Нет доступа" }
  const bot = await botUsername().catch(() => null)
  if (!bot) return { success: false as const, error: "Бот уведомлений не настроен" }
  const code = randomBytes(12).toString("hex")
  await db.telegramLink.upsert({
    where: { userId: user.id },
    update: { linkCode: code, linkCodeExpiresAt: new Date(Date.now() + 30 * 60_000) },
    create: { userId: user.id, linkCode: code, linkCodeExpiresAt: new Date(Date.now() + 30 * 60_000) },
  })
  return { success: true as const, url: `https://t.me/${bot}?start=${code}` }
}

export async function setTelegramPref(kind: NotifyKind, on: boolean) {
  const user = await me()
  if (!user || !(kind in PREF)) return { success: false as const }
  await db.telegramLink.upsert({
    where: { userId: user.id },
    update: { [PREF[kind]]: on },
    create: { userId: user.id, [PREF[kind]]: on },
  })
  return { success: true as const }
}

export async function unlinkTelegram() {
  const user = await me()
  if (!user) return { success: false as const }
  await db.telegramLink.updateMany({ where: { userId: user.id }, data: { chatId: null, username: null, linkedAt: null, linkCode: null } })
  return { success: true as const }
}

export async function sendTelegramTest() {
  const user = await me()
  if (!user) return { success: false as const, error: "Нет доступа" }
  const tg = await db.telegramLink.findUnique({ where: { userId: user.id } })
  if (!tg?.chatId) return { success: false as const, error: "Telegram не подключён" }
  try {
    await sendTelegram(tg.chatId, "🔔 Проверка: уведомления с сайта «Алеф» приходят сюда.")
    return { success: true as const }
  } catch {
    return { success: false as const, error: "Telegram не принял сообщение — подключите заново" }
  }
}
