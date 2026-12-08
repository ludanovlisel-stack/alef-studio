import { NextRequest, NextResponse } from "next/server"
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client"
import { ATTACHMENT_MAX_BYTES, ATTACHMENT_TYPES } from "@/lib/attachments"
import { attachmentOwner, attachmentPrefix } from "@/server/services/attachments"
import { spendDaily } from "@/server/services/ai-quota"

/** Upload permissions a day per user: plenty for homework and voice messages, not a free file host */
const UPLOADS_PER_DAY = 100

// The browser uploads straight to Blob storage (big phone photos and recordings do not fit a server request);
// this route only hands out a one-time permission, for the signed-in student or their teacher.

export async function POST(req: NextRequest) {
  const body = (await req.json()) as HandleUploadBody
  try {
    const json = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const { studentId } = JSON.parse(clientPayload || "{}") as { studentId?: string }
        const owner = await attachmentOwner(studentId)
        if (!owner) throw new Error("Нет доступа")
        if (!pathname.startsWith(attachmentPrefix(owner.studentId))) throw new Error("Нет доступа")
        if (!(await spendDaily("upload", owner.userId, UPLOADS_PER_DAY))) throw new Error("На сегодня загрузок больше нет — попробуйте завтра")
        return {
          allowedContentTypes: ATTACHMENT_TYPES,
          maximumSizeInBytes: ATTACHMENT_MAX_BYTES,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ userId: owner.userId, studentId: owner.studentId }),
        }
      },
    })
    return NextResponse.json(json)
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Ошибка загрузки" }, { status: 400 })
  }
}
