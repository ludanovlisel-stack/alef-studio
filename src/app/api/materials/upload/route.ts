import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"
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
  "audio/mp3": "AUDIO",
  "audio/wav": "AUDIO",
  "audio/ogg": "AUDIO",
  "video/mp4": "VIDEO",
  "video/webm": "VIDEO",
}

/** Pages and scripts are never stored: opened from the storage they could run code */
const BLOCKED_TYPES = /^(text\/html|application\/xhtml|image\/svg|application\/(x-)?javascript|text\/javascript)/i
const BLOCKED_EXT = /\.(html?|xhtml|svg|js|mjs)$/i
const MAX_MATERIAL_BYTES = 50 * 1024 * 1024

export async function POST(req: NextRequest) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const formData = await req.formData()
  const file = formData.get("file") as File | null
  if (!file) return NextResponse.json({ error: "No file" }, { status: 400 })
  if (file.size > MAX_MATERIAL_BYTES) return NextResponse.json({ error: "Файл больше 50 МБ" }, { status: 413 })
  if (BLOCKED_TYPES.test(file.type) || BLOCKED_EXT.test(file.name)) {
    return NextResponse.json({ error: "Такой тип файла загрузить нельзя" }, { status: 415 })
  }

  const materialType: MaterialType = MIME_TO_TYPE[file.type] ?? "OTHER"

  const material = await db.material.create({
    data: {
      title: file.name.replace(/\.[^.]+$/, ""),
      originalName: file.name,
      type: materialType,
      mimeType: file.type,
      fileSize: file.size,
      status: "UPLOADING" as MaterialStatus,
      uploadedBy: session.user.id,
    },
  })

  try {
    const blob = await put(`materials/${material.id}/${file.name}`, file, {
      access: "public",
      contentType: file.type,
    })

    await db.material.update({
      where: { id: material.id },
      data: { storageUrl: blob.url, status: "READY" as MaterialStatus },
    })

    return NextResponse.json({ id: material.id, storageUrl: blob.url })
  } catch (err) {
    await db.material.update({
      where: { id: material.id },
      data: { status: "ERROR" as MaterialStatus, errorMessage: String(err) },
    })
    return NextResponse.json({ error: "Upload failed" }, { status: 500 })
  }
}
