import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { canReadMaterial } from "@/server/services/student-access"

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  if (!(await canReadMaterial(session.user, id))) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const material = await db.material.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      title: true,
      originalName: true,
      type: true,
      mimeType: true,
      fileSize: true,
      storageUrl: true,
      level: true,
      levels: true,
      topics: true,
      tags: true,
      status: true,
      isPublic: true,
      createdAt: true,
    },
  })

  if (!material) return NextResponse.json({ error: "Not found" }, { status: 404 })

  return NextResponse.json(material)
}
