import { createHash } from "crypto"

export function getBotToken(): string | null {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() || null
}

// Derived from the bot token so only one env var has to be configured
export function webhookSecret(token: string): string {
  return createHash("sha256").update(`alef-telegram-webhook:${token}`).digest("hex").slice(0, 48)
}

export async function telegramApi<T>(token: string, method: string, params: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  })
  const data = (await res.json()) as { ok: boolean; result?: T; description?: string }
  if (!data.ok) throw new Error(`Telegram ${method}: ${data.description ?? res.status}`)
  return data.result as T
}

export async function downloadTelegramFile(token: string, fileId: string): Promise<{ bytes: ArrayBuffer; path: string }> {
  const file = await telegramApi<{ file_path?: string }>(token, "getFile", { file_id: fileId })
  if (!file.file_path) throw new Error("Telegram getFile: no file_path")
  const res = await fetch(`https://api.telegram.org/file/bot${token}/${file.file_path}`)
  if (!res.ok) throw new Error(`Telegram file download: ${res.status}`)
  return { bytes: await res.arrayBuffer(), path: file.file_path }
}
