// Photos, files and voice recordings in chat messages and homework answers: what both sides of the app share

export type AttachmentKindName = "IMAGE" | "AUDIO" | "FILE"

/** What a page gets about an attachment: never the stored URL, only /api/attachments/<id> */
export interface AttachmentView {
  id: string
  kind: AttachmentKindName
  name: string
  size: number
  durationSec: number | null
}

export const ATTACHMENT_MAX_BYTES = 25 * 1024 * 1024
export const ATTACHMENTS_PER_ITEM = 10
export const VOICE_MAX_SEC = 5 * 60

export const ATTACHMENT_TYPES = [
  "image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif",
  "audio/webm", "audio/mp4", "audio/mpeg", "audio/ogg", "audio/wav", "audio/x-wav", "audio/x-m4a", "audio/m4a", "audio/aac",
  "application/pdf", "text/plain",
  "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]

/** «audio/webm;codecs=opus» → «audio/webm» */
export const baseMime = (t: string) => t.split(";")[0].trim().toLowerCase()

export function kindOf(mime: string): AttachmentKindName {
  const t = baseMime(mime)
  if (t.startsWith("image/")) return "IMAGE"
  if (t.startsWith("audio/")) return "AUDIO"
  return "FILE"
}

export const attachmentUrl = (id: string) => `/api/attachments/${id}`

export function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} КБ`
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} МБ`
}

export function formatDuration(sec: number) {
  const s = Math.max(0, Math.round(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

/** A short line for a list or a notification: «🎤 Голосовое (0:42)», «📷 Фото», «📎 file.pdf» */
export function attachmentLabel(a: { kind: AttachmentKindName; name: string; durationSec?: number | null }) {
  if (a.kind === "AUDIO") return a.durationSec ? `🎤 Голосовое (${formatDuration(a.durationSec)})` : "🎤 Голосовое"
  if (a.kind === "IMAGE") return "📷 Фото"
  return `📎 ${a.name}`
}
