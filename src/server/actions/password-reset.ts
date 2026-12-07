"use server"

import { PASSWORD_MIN } from "@/lib/password"
import { createHash, randomBytes } from "crypto"
import bcrypt from "bcryptjs"
import { db } from "@/server/db"
import { escapeHtml, notifyUser, sendTelegram } from "@/server/services/notify"
import { isStaging } from "@/lib/stage"

// «Забыли пароль?». The site sends no e-mail, so: a one-time link to the user's Telegram (the site's bot),
// and when Telegram is not connected, the teacher is told and sets a new password in the student's card.

const TOKEN_TTL_MS = 60 * 60_000
const REPEAT_MS = 2 * 60_000

const hash = (token: string) => createHash("sha256").update(token).digest("hex")

/** Always the same answer, so the form never tells whether an e-mail has an account */
export async function requestPasswordReset(rawEmail: string) {
  const email = rawEmail.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { success: false as const, error: "Введите email, с которым вы входите на сайт" }

  try {
    // The same lookup as signing in: e-mail case does not matter
    const user = await db.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: {
        id: true, deletedAt: true,
        teacherProfile: { select: { isDemo: true } },
        studentProfile: { select: { id: true, firstName: true, lastName: true, teacher: { select: { userId: true, isDemo: true } } } },
      },
    })
    const demo = email === process.env.DEMO_EMAIL?.trim().toLowerCase() || user?.teacherProfile?.isDemo || user?.studentProfile?.teacher.isDemo
    if (!user || user.deletedAt || demo) return { success: true as const }

    // One request in two minutes is enough (a double click, or someone pressing the button for another person)
    const recent = await db.passwordReset.findFirst({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - REPEAT_MS) } } })
    if (recent) return { success: true as const }

    // The test copy has no bot: the one-time link is shown on the screen instead, so the whole reset can be tested
    if (isStaging()) {
      const token = randomBytes(32).toString("hex")
      await db.passwordReset.create({ data: { userId: user.id, tokenHash: hash(token), expiresAt: new Date(Date.now() + TOKEN_TTL_MS) } })
      return { success: true as const, stagingLink: `/reset-password?token=${token}` }
    }

    const tg = await db.telegramLink.findUnique({ where: { userId: user.id }, select: { chatId: true } })
    if (tg?.chatId) {
      const token = randomBytes(32).toString("hex")
      await db.passwordReset.create({ data: { userId: user.id, tokenHash: hash(token), expiresAt: new Date(Date.now() + TOKEN_TTL_MS) } })
      await sendTelegram(tg.chatId,
        "🔑 Вы попросили новый пароль для сайта LexIvrit.\nНажмите кнопку и придумайте новый пароль. Ссылка действует 1 час.\n\nЕсли это были не вы — ничего не делайте, старый пароль останется.",
        { label: "Задать новый пароль", path: `/reset-password?token=${token}` })
      return { success: true as const }
    }

    // No Telegram: the teacher sets a new password in the student's card
    const s = user.studentProfile
    if (s) {
      // Marks the request, so a second press in two minutes does not message the teacher again
      await db.passwordReset.create({ data: { userId: user.id, tokenHash: hash(randomBytes(32).toString("hex")), expiresAt: new Date(), usedAt: new Date() } })
      await notifyUser(s.teacher.userId, "messages",
        `🔑 <b>${escapeHtml(`${s.firstName} ${s.lastName}`.trim())}</b> забыл(а) пароль и просит новый на странице входа. Telegram у ученика не подключён — задайте новый пароль в карточке ученика и сообщите ему.`,
        { label: "Карточка ученика", path: `/teacher/students/${s.id}` })
    }
  } catch (e) {
    console.error("[password-reset] request", String(e).slice(0, 200))
  }
  return { success: true as const }
}

async function findValid(token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return null
  const row = await db.passwordReset.findUnique({ where: { tokenHash: hash(token) } })
  if (!row || row.usedAt || row.expiresAt < new Date()) return null
  return row
}

/** For the page: is the link still good */
export async function checkResetToken(token: string) {
  return !!(await findValid(token))
}

export async function resetPasswordWithToken(token: string, password: string) {
  const pwd = password.trim()
  if (pwd.length < PASSWORD_MIN) return { success: false as const, error: `Пароль — минимум ${PASSWORD_MIN} символов` }
  const row = await findValid(token)
  if (!row) return { success: false as const, error: "Ссылка устарела или уже использована. Попросите новую на странице входа." }
  // Claim the link first, so it works only once
  const claimed = await db.passwordReset.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } })
  if (!claimed.count) return { success: false as const, error: "Ссылка уже использована. Попросите новую на странице входа." }
  await db.user.update({ where: { id: row.userId }, data: { hashedPassword: await bcrypt.hash(pwd, 12) } })
  // Other links sent earlier stop working too
  await db.passwordReset.updateMany({ where: { userId: row.userId, usedAt: null }, data: { usedAt: new Date() } })
  return { success: true as const }
}
