import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { listDriveFiles } from "@/lib/drive"

export async function GET(req: NextRequest) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const folderId = req.nextUrl.searchParams.get("folderId") ?? "root"
  const pageToken = req.nextUrl.searchParams.get("pageToken") ?? undefined

  try {
    const result = await listDriveFiles(session.user.id, folderId, pageToken)
    return NextResponse.json(result)
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
