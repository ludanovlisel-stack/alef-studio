import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ materialId: string; filename: string }> }
) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { materialId } = await params

  const material = await db.material.findUnique({
    where: { id: materialId },
    select: { storageUrl: true },
  })

  if (!material?.storageUrl) {
    return NextResponse.json({ error: "File not found" }, { status: 404 })
  }

  return NextResponse.redirect(material.storageUrl)
}
