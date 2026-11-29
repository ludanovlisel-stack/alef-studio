import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"

export async function POST(_req: NextRequest) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  await db.driveConnection.updateMany({
    where: { userId: session.user.id },
    data: { isActive: false },
  })

  return NextResponse.json({ ok: true })
}
