"use server"

// «Возврат средств»: the student asks the teacher to give the money back. The site never moves money (the payment
// went through Morning, and the teacher refunds it there); it only makes the request plain and dated:
// • a message from the student in the chat with the teacher, so the request and her answer stay together;
// • a record in the audit log (what, when, from where) — the written request the refund is based on;
// • a Telegram message to the teacher at once (as for chat messages, if she keeps those on).

import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { after } from "next/server"
import { z } from "zod"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { PAY_PLANS } from "@/lib/payments"
import { notifyUser, quote } from "@/server/services/notify"

/** What can be named as the purchase: the site's plans, or something else (a transfer, an old price) */
const PURCHASES = { ...Object.fromEntries(Object.values(PAY_PLANS).map((p) => [p.key, `${p.title} — ${p.price} ₪`])), other: "Другое" } as Record<string, string>

const schema = z.object({
  purchase: z.string().refine((v) => v in PURCHASES, "Выберите, что вы покупали"),
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Укажите дату оплаты"),
  reason: z.string().trim().max(1000, "Слишком длинный текст").optional().default(""),
})

const day = (iso: string) => new Date(`${iso}T12:00:00Z`)
const ruDate = (iso: string) => day(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })

/** The student's last purchase on the site, to fill the form in: the plan and the day they went to pay */
export async function lastPurchase() {
  const session = await auth()
  if (session?.user?.role !== "STUDENT") return null
  const row = await db.auditLog.findFirst({
    where: { userId: session.user.id, action: "TERMS_ACCEPTED", entity: "Purchase" },
    orderBy: { createdAt: "desc" },
    select: { after: true, createdAt: true },
  })
  const plan = (row?.after as { plan?: string } | null)?.plan
  return row && plan && plan in PURCHASES ? { purchase: plan, paidOn: row.createdAt.toISOString().slice(0, 10) } : null
}

export async function requestRefund(input: { purchase: string; paidOn: string; reason?: string }) {
  const session = await auth()
  if (session?.user?.role !== "STUDENT") return { success: false as const, error: "Нет доступа" }
  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true, firstName: true, lastName: true, teacher: { select: { userId: true } } },
  })
  if (!student) return { success: false as const, error: "Нет доступа" }

  const parsed = schema.safeParse(input)
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте форму" }
  const { purchase, paidOn, reason } = parsed.data
  const paid = day(paidOn)
  if (Number.isNaN(paid.getTime()) || paid.getTime() > Date.now() + 86_400_000) return { success: false as const, error: "Проверьте дату оплаты" }

  // One request a day is enough: a second press must not flood the teacher
  const recent = await db.auditLog.count({
    where: { userId: session.user.id, action: "REFUND_REQUEST", createdAt: { gt: new Date(Date.now() - 86_400_000) } },
  })
  if (recent) return { success: false as const, error: "Просьба о возврате уже отправлена сегодня. Ответ придёт в «Сообщения»" }

  const daysSince = Math.floor((Date.now() - paid.getTime()) / 86_400_000)
  const what = PURCHASES[purchase]
  const text = [
    "Прошу вернуть деньги.",
    `Что покупал(а): ${what}`,
    `Дата оплаты: ${ruDate(paidOn)}`,
    reason ? `Причина: ${reason}` : null,
  ].filter(Boolean).join("\n")

  const h = await headers()
  await db.$transaction([
    db.auditLog.create({
      data: {
        userId: session.user.id, action: "REFUND_REQUEST", entity: "Purchase",
        after: { purchase, title: what, paidOn, reason, daysSince },
        ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
        userAgent: h.get("user-agent"),
      },
    }),
    db.message.create({ data: { studentId: student.id, authorId: session.user.id, fromTeacher: false, text } }),
  ])

  const name = `${student.firstName} ${student.lastName}`.trim()
  after(() => notifyUser(student.teacher.userId, "messages", [
    `💸 <b>${quote(name, 80)}</b> просит вернуть деньги`,
    `Что покупал(а): ${quote(what, 80)}`,
    `Дата оплаты: ${ruDate(paidOn)} (${daysSince} дн. назад)`,
    reason ? `Причина: ${quote(reason)}` : null,
    daysSince > 14 ? "\nПо условиям сайта отказаться можно в течение 14 дней со дня оплаты — проверьте дату." : null,
    "\nВозврат делается в Morning по этой оплате; ответьте ученику в «Сообщениях».",
  ].filter((l) => l !== null).join("\n"), { label: "Открыть переписку", path: `/teacher/messages?s=${student.id}` }))

  revalidatePath("/student/messages")
  return { success: true as const }
}
