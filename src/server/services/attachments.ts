import { auth } from "@/auth"
import { db } from "@/server/db"
import type { AttachmentView } from "@/lib/attachments"

/**
 * Whose attachments the signed-in user may add or see: a student — their own; the teacher — her students'.
 * Returns the student id to use, or null when the user may not.
 */
export async function attachmentOwner(studentId?: string | null) {
  const session = await auth()
  const user = session?.user
  if (!user) return null
  if (user.role === "STUDENT") {
    const s = await db.studentProfile.findUnique({ where: { userId: user.id }, select: { id: true } })
    if (!s || (studentId && studentId !== s.id)) return null
    return { userId: user.id, studentId: s.id, isTeacher: false }
  }
  if (user.role === "TEACHER" && studentId) {
    const s = await db.studentProfile.findFirst({ where: { id: studentId, teacher: { userId: user.id } }, select: { id: true } })
    return s ? { userId: user.id, studentId: s.id, isTeacher: true } : null
  }
  return null
}

/** The Blob store this site writes to: «<store>.public.blob.vercel-storage.com» */
export function blobHost() {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim() ?? ""
  const store = token.split("_")[3]
  return store ? `${store.toLowerCase()}.public.blob.vercel-storage.com` : null
}

export const attachmentPrefix = (studentId: string) => `att/${studentId}/`

export const toAttachmentView = (a: { id: string; kind: AttachmentView["kind"]; name: string; size: number; durationSec: number | null }): AttachmentView =>
  ({ id: a.id, kind: a.kind, name: a.name, size: a.size, durationSec: a.durationSec })

/** Ties the user's just-uploaded attachments to a message or a homework; returns those tied */
export async function linkAttachments(ids: string[] | undefined, by: { userId: string; studentId: string }, to: { messageId: string } | { homeworkId: string }) {
  const list = [...new Set(ids ?? [])].slice(0, 10)
  if (!list.length) return []
  await db.attachment.updateMany({
    where: { id: { in: list }, uploaderId: by.userId, studentId: by.studentId, messageId: null, homeworkId: null },
    data: to,
  })
  const rows = await db.attachment.findMany({ where: { id: { in: list }, ...to }, orderBy: { createdAt: "asc" } })
  return rows.map(toAttachmentView)
}

/** Are these upload ids the user's own and still free (for a message with no text) */
export async function freeAttachmentCount(ids: string[] | undefined, by: { userId: string; studentId: string }) {
  const list = [...new Set(ids ?? [])]
  if (!list.length) return 0
  return db.attachment.count({ where: { id: { in: list }, uploaderId: by.userId, studentId: by.studentId, messageId: null, homeworkId: null } })
}
