import { NextRequest, NextResponse } from "next/server"
import { timingSafeEqual } from "crypto"
import { put } from "@vercel/blob"
import { db } from "@/server/db"
import { getBotToken, webhookSecret, downloadTelegramFile } from "@/lib/telegram"
import { sendTelegram } from "@/server/services/notify"
import { projectChatId } from "@/server/services/project-chat"

type TgUser = { first_name?: string; last_name?: string; username?: string }
type TgMessage = {
  message_id: number
  date: number
  chat: { id: number; type?: string; title?: string; first_name?: string; last_name?: string }
  from?: TgUser
  text?: string
  caption?: string
  photo?: { file_id: string; file_size?: number }[]
  document?: { file_id: string; mime_type?: string; file_size?: number }
}
type TgUpdate = { update_id: number; message?: TgMessage; edited_message?: TgMessage }

const MAX_IMAGE_BYTES = 10 * 1024 * 1024

function sameSecret(a: string, b: string) {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  return ab.length === bb.length && timingSafeEqual(ab, bb)
}

export async function POST(req: NextRequest) {
  const token = getBotToken()
  if (!token) return NextResponse.json({ error: "not configured" }, { status: 503 })

  const header = req.headers.get("x-telegram-bot-api-secret-token") ?? ""
  if (!sameSecret(header, webhookSecret(token))) {
    return NextResponse.json({ error: "forbidden" }, { status: 401 })
  }

  const update = (await req.json()) as TgUpdate
  const msg = update.message ?? update.edited_message
  if (!msg) return NextResponse.json({ ok: true })

  // A private chat with the bot is only for notifications: never stored with the project feedback
  if (msg.chat.type === "private") {
    if (!update.edited_message) await linkPrivateChat(msg)
    return NextResponse.json({ ok: true })
  }

  // Only the project chat (pinned by id, not by its title): any other group the bot is added to is ignored
  const allowedChat = await projectChatId()
  if (allowedChat && String(msg.chat.id) !== allowedChat) return NextResponse.json({ ok: true })

  let photoUrl: string | null = null
  const image =
    msg.photo?.at(-1) ??
    (msg.document?.mime_type?.startsWith("image/") ? msg.document : undefined)
  if (image && (image.file_size ?? 0) <= MAX_IMAGE_BYTES) {
    try {
      const file = await downloadTelegramFile(token, image.file_id)
      const ext = file.path.split(".").pop() || "jpg"
      const blob = await put(`telegram/${msg.chat.id}/${msg.message_id}.${ext}`, file.bytes, {
        access: "public",
        addRandomSuffix: true,
      })
      photoUrl = blob.url
    } catch (err) {
      console.error("[telegram] photo download failed", err)
    }
  }

  // Service events (member joined, title changed, stickers...) carry no feedback
  const text = msg.text ?? msg.caption ?? null
  if (!text && !photoUrl && !image) return NextResponse.json({ ok: true })

  const from = msg.from
  const fromName = from ? [from.first_name, from.last_name].filter(Boolean).join(" ") || null : null
  const chatTitle = msg.chat.title ?? ([msg.chat.first_name, msg.chat.last_name].filter(Boolean).join(" ") || null)

  await db.telegramMessage.upsert({
    where: { updateId: BigInt(update.update_id) },
    update: {},
    create: {
      updateId: BigInt(update.update_id),
      chatId: String(msg.chat.id),
      chatTitle,
      messageId: msg.message_id,
      fromName,
      fromUsername: from?.username ?? null,
      text,
      photoUrl,
      isEdited: !!update.edited_message,
      sentAt: new Date(msg.date * 1000),
    },
  })

  return NextResponse.json({ ok: true })
}

/** «/start <code>» from the link on the site's settings page ties this chat to the user */
async function linkPrivateChat(msg: TgMessage) {
  const chatId = String(msg.chat.id)
  const code = msg.text?.match(/^\/start\s+([a-f0-9]{24})\s*$/i)?.[1]
  try {
    if (!code) {
      await sendTelegram(chatId, "Это бот уведомлений сайта «Алеф · Студия иврита». Чтобы получать уведомления, откройте на сайте «Настройки» и нажмите «Подключить Telegram».")
      return
    }
    const link = await db.telegramLink.findUnique({ where: { linkCode: code } })
    if (!link || !link.linkCodeExpiresAt || link.linkCodeExpiresAt < new Date()) {
      await sendTelegram(chatId, "Ссылка устарела. Откройте на сайте «Настройки» и нажмите «Подключить Telegram» ещё раз.")
      return
    }
    await db.telegramLink.update({
      where: { id: link.id },
      data: { chatId, username: msg.from?.username ?? null, linkedAt: new Date(), linkCode: null, linkCodeExpiresAt: null },
    })
    await sendTelegram(chatId, "✅ Готово! Уведомления с сайта «Алеф» будут приходить сюда. Какие именно — можно выбрать на сайте в настройках.")
  } catch (e) {
    console.error("[telegram] link", e)
  }
}
