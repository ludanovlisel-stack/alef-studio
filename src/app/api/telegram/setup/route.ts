import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { getBotToken, webhookSecret, telegramApi } from "@/lib/telegram"
import { isDemoTeacherUser } from "@/server/services/demo"
import { siteUrl } from "@/server/services/notify"

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)

function page(title: string, lines: string[]) {
  const body = lines.map((l) => `<p>${l}</p>`).join("")
  return new NextResponse(
    `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Telegram-бот</title>
<style>body{font-family:system-ui,sans-serif;max-width:640px;margin:40px auto;padding:0 16px;line-height:1.5;color:#222;background:#fff}h1{font-size:22px}p{margin:10px 0}.ok{color:#15803d}.bad{color:#b91c1c}</style>
</head><body><h1>${title}</h1>${body}</body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  )
}

export async function GET() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER" || (await isDemoTeacherUser(session.user.id))) {
    return page("Нет доступа", ["Откройте эту страницу, войдя на сайт как учитель."])
  }

  const token = getBotToken()
  if (!token) {
    return page("Бот ещё не подключён", [
      `<span class="bad">В настройках Vercel нет TELEGRAM_BOT_TOKEN.</span>`,
      "Добавьте ключ бота в Vercel и выложите сайт заново, потом обновите эту страницу.",
    ])
  }

  try {
    // The address comes from the site settings, not from the request: the bot must point at the real site
    const url = siteUrl("/api/telegram/webhook")
    await telegramApi(token, "setWebhook", {
      url,
      secret_token: webhookSecret(token),
      allowed_updates: ["message", "edited_message"],
    })
    const me = await telegramApi<{ username: string; can_read_all_group_messages?: boolean }>(token, "getMe")
    const info = await telegramApi<{ url: string; pending_update_count: number; last_error_message?: string }>(
      token, "getWebhookInfo",
    )
    const count = await db.telegramMessage.count()

    const lines = [
      `<span class="ok">✓ Бот @${esc(me.username)} подключён к сайту.</span>`,
      me.can_read_all_group_messages
        ? `<span class="ok">✓ Бот видит все сообщения в группах.</span>`
        : `<span class="bad">✗ Бот видит в группе только команды. В @BotFather: /mybots → @${esc(me.username)} → Bot Settings → Group Privacy → Turn off. После этого удалите бота из группы и добавьте снова.</span>`,
      `Сообщений сохранено: ${count}.`,
    ]
    if (info.last_error_message) lines.push(`<span class="bad">Последняя ошибка доставки: ${esc(info.last_error_message)}</span>`)
    return page("Telegram-бот", lines)
  } catch (err) {
    console.error("[telegram] setup failed", err)
    return page("Не удалось подключить бота", [
      `<span class="bad">${esc(err instanceof Error ? err.message : "Неизвестная ошибка")}</span>`,
      "Проверьте, что ключ бота в Vercel скопирован полностью.",
    ])
  }
}
