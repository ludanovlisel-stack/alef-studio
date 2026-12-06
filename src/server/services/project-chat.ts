import { db } from "@/server/db"
import { getBotToken, telegramApi } from "@/lib/telegram"

// Notes to the project's feedback chat (where the tester reports problems): «what was fixed».
// They are queued in SiteSettings by `npm run tg:send` and sent by the scheduler, which has the bot token.

export const PROJECT_CHAT_TITLE = "Алеф (проект)"
export const PROJECT_CHAT_OUTBOX_KEY = "telegram.projectChat.outbox"

export type OutboxNote = { id: string; text: string }

export function readOutbox(value: unknown): OutboxNote[] {
  const list = (value as { notes?: unknown } | null)?.notes
  return Array.isArray(list)
    ? list.filter((n): n is OutboxNote => !!n && typeof n.id === "string" && typeof n.text === "string" && n.text.trim() !== "")
    : []
}

/** Sends queued notes to the project chat; returns how many were sent */
export async function sendProjectChatOutbox(): Promise<number> {
  const row = await db.siteSettings.findUnique({ where: { key: PROJECT_CHAT_OUTBOX_KEY } })
  const notes = readOutbox(row?.value)
  if (!notes.length) return 0
  const token = getBotToken()
  if (!token) return 0
  const chat = await db.telegramMessage.findFirst({ where: { chatTitle: PROJECT_CHAT_TITLE }, orderBy: { sentAt: "desc" }, select: { chatId: true } })
  if (!chat) return 0

  const sent = new Set<string>()
  for (const n of notes) {
    try {
      await telegramApi(token, "sendMessage", { chat_id: chat.chatId, text: n.text.slice(0, 4000), disable_web_page_preview: true })
      sent.add(n.id)
    } catch (e) {
      console.error("[project-chat]", String(e).slice(0, 200))
      break
    }
  }
  if (sent.size) {
    // Re-read: a new note may have been queued while these were being sent
    const fresh = readOutbox((await db.siteSettings.findUnique({ where: { key: PROJECT_CHAT_OUTBOX_KEY } }))?.value)
    await db.siteSettings.update({ where: { key: PROJECT_CHAT_OUTBOX_KEY }, data: { value: { notes: fresh.filter((n) => !sent.has(n.id)) } } })
  }
  return sent.size
}
