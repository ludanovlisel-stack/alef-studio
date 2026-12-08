import { db } from "@/server/db"
import { openToken, sealToken } from "@/lib/token-crypto"

export type DriveFile = {
  id: string
  name: string
  mimeType: string
  size?: string
  modifiedTime?: string
  webViewLink?: string
  iconLink?: string
  parents?: string[]
}

const MIME_FOLDER = "application/vnd.google-apps.folder"

async function refreshIfNeeded(conn: { userId: string; accessToken: string; refreshToken: string; expiresAt: Date }) {
  if (conn.expiresAt > new Date(Date.now() + 60_000)) return openToken(conn.accessToken)

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: openToken(conn.refreshToken),
      grant_type: "refresh_token",
    }),
  })

  if (!res.ok) throw new Error("Failed to refresh token")
  const tokens = await res.json()

  await db.driveConnection.update({
    where: { userId: conn.userId },
    data: {
      accessToken: sealToken(tokens.access_token),
      expiresAt: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
    },
  })

  return tokens.access_token as string
}

export async function getDriveConnection(userId: string) {
  return db.driveConnection.findUnique({ where: { userId, isActive: true } })
}

export async function listDriveFiles(userId: string, folderId = "root", pageToken?: string) {
  const conn = await getDriveConnection(userId)
  if (!conn) throw new Error("Drive not connected")

  const token = await refreshIfNeeded(conn)

  const params = new URLSearchParams({
    q: `'${folderId}' in parents and trashed = false`,
    fields: "nextPageToken,files(id,name,mimeType,size,modifiedTime,webViewLink,iconLink,parents)",
    orderBy: "folder,name",
    pageSize: "50",
    ...(pageToken ? { pageToken } : {}),
  })

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  })

  if (!res.ok) throw new Error("Failed to list Drive files")
  return res.json() as Promise<{ files: DriveFile[]; nextPageToken?: string }>
}

/** Same cap as a material uploaded from the computer */
export const DRIVE_MAX_BYTES = 50 * 1024 * 1024

export class FileTooLargeError extends Error {}

/** The response body, stopping as soon as it grows past `max` bytes instead of holding a huge file in memory */
async function readCapped(res: Response, max: number): Promise<Buffer> {
  if (Number(res.headers.get("content-length") ?? 0) > max) throw new FileTooLargeError("Файл больше 50 МБ")
  if (!res.body) return Buffer.alloc(0)
  const reader = res.body.getReader()
  const parts: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > max) {
      await reader.cancel().catch(() => {})
      throw new FileTooLargeError("Файл больше 50 МБ")
    }
    parts.push(value)
  }
  return Buffer.concat(parts)
}

export async function downloadDriveFile(userId: string, fileId: string, mimeType: string) {
  const conn = await getDriveConnection(userId)
  if (!conn) throw new Error("Drive not connected")

  const token = await refreshIfNeeded(conn)

  // Google Docs need export
  const googleExportMap: Record<string, string> = {
    "application/vnd.google-apps.document": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.google-apps.spreadsheet": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.google-apps.presentation": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  }

  const exportMime = googleExportMap[mimeType]
  const url = exportMime
    ? `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/export?mimeType=${encodeURIComponent(exportMime)}`
    : `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`

  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) throw new Error("Failed to download file")

  return { buffer: await readCapped(res, DRIVE_MAX_BYTES), mimeType: exportMime ?? mimeType }
}
