"use server"

import { db } from "@/server/db"
import { ATTACHMENT_MAX_BYTES, ATTACHMENT_TYPES, baseMime, kindOf, VOICE_MAX_SEC, type AttachmentView } from "@/lib/attachments"
import { attachmentOwner, attachmentPrefix, blobHost, toAttachmentView } from "@/server/services/attachments"

/** After the browser uploaded a file to Blob storage: remember it (not tied to a message or homework yet) */
export async function registerAttachment(input: {
  url: string; name: string; mimeType: string; size: number; durationSec?: number | null; studentId?: string | null
}): Promise<{ success: true; attachment: AttachmentView } | { success: false; error: string }> {
  const owner = await attachmentOwner(input.studentId)
  if (!owner) return { success: false, error: "Нет доступа" }
  let url: URL
  try {
    url = new URL(input.url)
  } catch {
    return { success: false, error: "Файл не загрузился" }
  }
  // Only a file this user just put into this site's storage, under this student's folder
  if (url.protocol !== "https:" || url.host !== blobHost() || !decodeURIComponent(url.pathname).startsWith(`/${attachmentPrefix(owner.studentId)}`)) {
    return { success: false, error: "Файл не загрузился" }
  }
  // A file goes into one attachment only: someone else's already attached file can't be taken over (and later deleted)
  if (await db.attachment.findFirst({ where: { url: url.toString() }, select: { id: true } })) {
    return { success: false, error: "Файл не загрузился" }
  }
  const mime = baseMime(input.mimeType || "")
  if (!ATTACHMENT_TYPES.includes(mime)) return { success: false, error: "Такой файл не подходит" }
  const size = Math.max(0, Math.round(Number(input.size) || 0))
  if (size > ATTACHMENT_MAX_BYTES) return { success: false, error: "Файл слишком большой" }
  const duration = input.durationSec ? Math.min(VOICE_MAX_SEC + 5, Math.max(1, Math.round(input.durationSec))) : null
  const a = await db.attachment.create({
    data: {
      studentId: owner.studentId,
      uploaderId: owner.userId,
      kind: kindOf(mime),
      url: url.toString(),
      name: (input.name || "файл").slice(0, 200),
      mimeType: mime,
      size,
      durationSec: duration,
    },
  })
  return { success: true, attachment: toAttachmentView(a) }
}

/** The folder the browser uploads into: this student's own */
export async function getAttachmentFolder(studentId?: string | null) {
  const owner = await attachmentOwner(studentId)
  return owner ? attachmentPrefix(owner.studentId) : null
}
