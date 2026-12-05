import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { db } from "@/server/db"

// Opens an attachment for the student it belongs to and their teacher only

export const dynamic = "force-dynamic"

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user) return new NextResponse("Нет доступа", { status: 401 })
  const { id } = await params
  const a = await db.attachment.findUnique({
    where: { id },
    select: { url: true, student: { select: { userId: true, teacher: { select: { userId: true } } } } },
  })
  const allowed = a && (a.student.userId === user.id || a.student.teacher.userId === user.id)
  if (!a || !allowed) return new NextResponse("Не найдено", { status: 404 })
  // The storage serves the file itself (with seeking in a recording); the address is known only to those let in here
  return NextResponse.redirect(a.url, { status: 302, headers: { "Cache-Control": "private, no-store" } })
}
