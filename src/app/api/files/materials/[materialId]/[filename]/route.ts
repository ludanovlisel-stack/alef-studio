import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { readFile } from "fs/promises"
import path from "path"

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ materialId: string; filename: string }> }
) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { materialId, filename } = await params
  const uploadDir = process.env.UPLOAD_DIR ?? "./uploads"
  const filePath = path.join(process.cwd(), uploadDir, "materials", materialId, decodeURIComponent(filename))

  try {
    const buffer = await readFile(filePath)
    const ext = filename.split(".").pop()?.toLowerCase() ?? ""
    const contentTypeMap: Record<string, string> = {
      pdf: "application/pdf",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      png: "image/png",
      gif: "image/gif",
      webp: "image/webp",
      mp3: "audio/mpeg",
      wav: "audio/wav",
      ogg: "audio/ogg",
      mp4: "video/mp4",
      webm: "video/webm",
      txt: "text/plain",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }
    const contentType = contentTypeMap[ext] ?? "application/octet-stream"
    return new NextResponse(buffer, { headers: { "Content-Type": contentType } })
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 })
  }
}
