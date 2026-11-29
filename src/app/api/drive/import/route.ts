import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { downloadDriveFile } from "@/lib/drive"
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

export async function POST(req: NextRequest) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const { fileId, fileName, mimeType, driveFileVersion } = await req.json()
  if (!fileId || !fileName || !mimeType) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 })
  }

  const existing = await db.driveSync.findUnique({ where: { driveFileId: fileId } })
  if (existing) {
    return NextResponse.json({ error: "Already imported", materialId: existing.materialId }, { status: 409 })
  }

  const { buffer, mimeType: actualMime } = await downloadDriveFile(session.user.id, fileId, mimeType)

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
