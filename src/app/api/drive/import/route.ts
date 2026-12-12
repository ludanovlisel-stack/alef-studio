import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { downloadDriveFile, FileTooLargeError } from "@/lib/drive"
import { put } from "@vercel/blob"
import { MaterialType, MaterialStatus } from "@prisma/client"

const MIME_TO_TYPE: Record<string, MaterialType> = {
  "application/pdf": "PDF",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
  "text/plain": "TXT",
  "image/jpeg": "IMAGE",
  "image/png": "IMAGE",
  "image/gif": "IMAGE",
  "image/webp": "IMAGE",
  "audio/mpeg": "AUDIO",
  "audio/wav": "AUDIO",
  "video/mp4": "VIDEO",
  "application/vnd.google-apps.document": "DOCX",
  "application/vnd.google-apps.spreadsheet": "OTHER",
  "application/vnd.google-apps.presentation": "OTHER",
}

function extForMime(mime: string) {
  const map: Record<string, string> = {
    "application/pdf": "pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    "text/plain": "txt",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/gif": "gif",
    "image/webp": "webp",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
    "video/mp4": "mp4",
  }
  return map[mime] ?? "bin"
}

/** Pages and scripts are never stored: opened from the storage they could run code (as in materials/upload) */
const BLOCKED_TYPES = /^(text\/html|application\/xhtml|image\/svg|application\/(x-)?javascript|text\/javascript)/i
/** Types the storage may serve as they are; any other file is kept as a plain download */
const SAFE_TYPES = new Set(["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain", "image/jpeg", "image/png", "image/gif", "image/webp", "audio/mpeg", "audio/wav", "video/mp4"])

export async function POST(req: NextRequest) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const { fileId, fileName, mimeType, driveFileVersion } = await req.json()
  if (!fileId || !fileName || !mimeType || typeof fileName !== "string" || typeof mimeType !== "string") {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 })
  }
  // The type comes from the browser: a page or a script is refused before anything is downloaded (audit 12.12.2026)
  if (BLOCKED_TYPES.test(mimeType) || /\.(html?|xhtml|svg|js|mjs)$/i.test(fileName)) {
    return NextResponse.json({ error: "Такой тип файла загрузить нельзя" }, { status: 415 })
  }

  const existing = await db.driveSync.findUnique({ where: { driveFileId: fileId } })
  if (existing) {
    return NextResponse.json({ error: "Already imported", materialId: existing.materialId }, { status: 409 })
  }

  let downloaded: Awaited<ReturnType<typeof downloadDriveFile>>
  try {
    downloaded = await downloadDriveFile(session.user.id, String(fileId), String(mimeType))
  } catch (e) {
    if (e instanceof FileTooLargeError) return NextResponse.json({ error: "Файл больше 50 МБ" }, { status: 413 })
    throw e
  }
  const { buffer } = downloaded
  // Only a known safe type is stored as it is; anything else becomes a plain download the browser does not open as a page
  const actualMime = SAFE_TYPES.has(downloaded.mimeType) ? downloaded.mimeType : "application/octet-stream"

  const materialType: MaterialType = MIME_TO_TYPE[actualMime] ?? MIME_TO_TYPE[mimeType] ?? "OTHER"
  const ext = extForMime(actualMime)
  const safeFileName = `${fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}.${ext}`

  const material = await db.material.create({
    data: {
      title: fileName,
      originalName: safeFileName,
      type: materialType,
      mimeType: actualMime,
      fileSize: buffer.length,
      status: "UPLOADING" as MaterialStatus,
      googleDriveId: fileId,
      uploadedBy: session.user.id,
    },
  })

  try {
    const blob = await put(`materials/${material.id}/${safeFileName}`, buffer, {
      access: "public",
      contentType: actualMime,
    })

    await db.material.update({
      where: { id: material.id },
      data: { storageUrl: blob.url, status: "READY" as MaterialStatus },
    })

    await db.driveSync.create({
      data: {
        materialId: material.id,
        driveFileId: fileId,
        driveFileVersion: driveFileVersion ?? null,
        lastSyncAt: new Date(),
        status: "synced",
      },
    })

    return NextResponse.json({ materialId: material.id, storageUrl: blob.url })
  } catch (err) {
    await db.material.update({
      where: { id: material.id },
      data: { status: "ERROR" as MaterialStatus, errorMessage: String(err) },
    })
    return NextResponse.json({ error: "Import failed" }, { status: 500 })
  }
}
