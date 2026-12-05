import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { canReadMaterial } from "@/server/services/student-access"

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ materialId: string; filename: string }> }
) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { materialId } = await params
  // A student opens only a public material or one given to them
  if (!(await canReadMaterial(session.user, materialId))) {
    return NextResponse.json({ error: "File not found" }, { status: 404 })
  }

  const material = await db.material.findFirst({
    where: { id: materialId, deletedAt: null },
    select: { storageUrl: true },
  })

  if (!material?.storageUrl) {
    return NextResponse.json({ error: "File not found" }, { status: 404 })
  }

  return NextResponse.redirect(material.storageUrl, { headers: { "Cache-Control": "private, no-store" } })
}
