import { NextResponse } from "next/server"
import { db } from "@/server/db"
import { waLink } from "@/lib/whatsapp"

export const dynamic = "force-dynamic"

const HELLO = "Здравствуйте! Хочу заказать перевод документа."

/**
 * «Написать в WhatsApp» on /translations: a chat with the teacher, the greeting already typed.
 * The number is read from her profile here, so the pages stay free of database reads;
 * without a number the visitor goes back to the order form.
 */
export async function GET(req: Request) {
  const teacher = await db.teacherProfile.findFirst({
    where: { isDemo: false },
    orderBy: { user: { createdAt: "asc" } },
    select: { whatsapp: true },
  }).catch(() => null)
  const number = teacher?.whatsapp?.replace(/\D/g, "") || null
  return NextResponse.redirect(number ? waLink(number, HELLO) : new URL("/translations", req.url), 302)
}
