import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { writeFile, mkdir } from "fs/promises"
import path from "path"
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

export async function POST(req: NextRequest) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const formData = await req.formData()
  const file = formData.get("file") as File | null
  if (!file) return NextResponse.json({ error: "No file" }, { status: 400 })

  const bytes = await file.arrayBuffer()
  const buffer = Buffer.from(bytes)

  const materialType: MaterialType = MIME_TO_TYPE[file.type] ?? "OTHER"

  // Create DB record first to get ID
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
    const uploadDir = path.join(process.cwd(), process.env.UPLOAD_DIR ?? "./uploads", "materials", material.id)
    await mkdir(uploadDir, { recursive: true })

    const filePath = path.join(uploadDir, file.name)
    await writeFile(filePath, buffer)

    const storageUrl = `/api/files/materials/${material.id}/${encodeURIComponent(file.name)}`

    await db.material.update({
      where: { id: material.id },
      data: { storageUrl, status: "READY" as MaterialStatus },
    })

    return NextResponse.json({ id: material.id, storageUrl })
  } catch (err) {
    await db.material.update({
      where: { id: material.id },
      data: { status: "ERROR" as MaterialStatus, errorMessage: String(err) },
    })
    return NextResponse.json({ error: "Upload failed" }, { status: 500 })
  }
}
