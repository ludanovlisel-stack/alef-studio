"use server"

import { PASSWORD_MIN } from "@/lib/password"
// The step before card payment: the student agrees to the purchase terms and, if new, gets a cabinet right away;
// the teacher hears about it in Telegram and checks the payment itself in Morning. Then the student goes to
// Morning's payment page. The site does not learn whether the payment went through.
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { after } from "next/server"
import { AuthError } from "next-auth"
import bcrypt from "bcryptjs"
import { z } from "zod"
import { auth, signIn } from "@/auth"
import { db } from "@/server/db"
import { escapeHtml, notifyTeachers, quote } from "@/server/services/notify"
import { PAY_COUNTRIES, PAY_LEVELS, payPlan, type PayPlan } from "@/lib/payments"

export interface PurchaseState {
  error?: string
  /** The address is taken: the student should sign in first */
  needsLogin?: boolean
}

/** The date shown on the terms page: what the student agreed to */
const TERMS_VERSION = "6 декабря 2026"

const PER_HOUR = 5
/**
 * New cabinets from one address in the last hour. Kept in the database, so every server sees the same count
 * and a restart does not reset it. The try is written first, then counted: tries sent at once see each other.
 */
async function tooMany(ip: string) {
  await db.auditLog.create({ data: { action: "SIGNUP_TRY", entity: "Purchase", ip } })
    .catch((e) => console.error("[purchase] try not recorded", e instanceof Error ? e.message : e))
  const since = new Date(Date.now() - 3_600_000)
  const tries = await db.auditLog.count({ where: { action: "SIGNUP_TRY", entity: "Purchase", ip, createdAt: { gte: since } } })
  return tries > PER_HOUR
}

const newStudentSchema = z.object({
  firstName: z.string().trim().min(1, "Введите имя").max(60),
  lastName: z.string().trim().min(1, "Введите фамилию").max(60),
  email: z.string().trim().toLowerCase().email("Проверьте email").max(120),
  phone: z.string().trim().max(40).refine((v) => { const n = v.replace(/\D/g, "").length; return n >= 7 && n <= 15 }, "Укажите телефон полностью"),
  country: z.enum(PAY_COUNTRIES, { message: "Выберите страну" }),
  password: z.string().min(PASSWORD_MIN, `Пароль — минимум ${PASSWORD_MIN} символов`).max(100),
  level: z.string().optional(),
})

async function teacherProfileId() {
  const t = await db.teacherProfile.findFirst({
    where: { isDemo: false, user: { role: "TEACHER", deletedAt: null } },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  })
  return t?.id ?? null
}

async function recordConsent(userId: string, plan: PayPlan, ip: string, userAgent: string | null) {
  await db.auditLog.create({
    data: {
      userId,
      action: "TERMS_ACCEPTED",
      entity: "Purchase",
      after: { plan: plan.key, title: plan.title, price: plan.price, terms: TERMS_VERSION },
      ip,
      userAgent,
    },
  })
}

function purchaseMessage(kind: "new" | "existing", who: { name: string; email: string; phone?: string | null; country?: string }, plan: PayPlan) {
  return [
    kind === "new" ? "💳 <b>Новый ученик перешёл к оплате</b>" : "💳 <b>Ученик перешёл к оплате</b>",
    `Имя: ${quote(who.name, 120)}`,
    `Почта: ${quote(who.email, 120)}`,
    who.phone ? `Телефон: ${quote(who.phone, 40)}` : null,
    who.country ? `Страна: ${escapeHtml(who.country)}` : null,
    `Тариф: ${escapeHtml(plan.title)} — ${plan.price} ₪`,
    kind === "new" ? "Кабинет создан. Проверьте, пришла ли оплата в Morning." : "Проверьте, пришла ли оплата в Morning.",
  ].filter(Boolean).join("\n")
}

export async function startPurchase(planKey: string, _prev: PurchaseState, form: FormData): Promise<PurchaseState> {
  const plan = payPlan(planKey)
  if (!plan) return { error: "Оплата картой для этого тарифа пока недоступна" }
  if (form.get("terms") !== "on") return { error: "Отметьте, что вы согласны с условиями покупки" }

  const h = await headers()
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"
  const userAgent = h.get("user-agent")?.slice(0, 300) ?? null

  const session = await auth()

  // Already signed in: a student buys for their own cabinet
  if (session?.user?.id) {
    if (session.user.role !== "STUDENT") redirect(plan.link)
    const s = await db.studentProfile.findUnique({
      where: { userId: session.user.id },
      select: { id: true, firstName: true, lastName: true, phone: true, user: { select: { email: true } } },
    })
    await recordConsent(session.user.id, plan, ip, userAgent).catch((e) => console.error("[purchase] consent", e))
    if (s) {
      const name = `${s.firstName} ${s.lastName}`.trim()
      after(() => notifyTeachers("bookings", purchaseMessage("existing", { name, email: s.user.email, phone: s.phone }, plan),
        { label: "Открыть ученика", path: `/teacher/students/${s.id}` }))
    }
    redirect(plan.link)
  }

  // Only bots fill this field in
  if (String(form.get("website") ?? "").trim()) return { error: "Не получилось — попробуйте ещё раз" }

  const parsed = newStudentSchema.safeParse({
    firstName: form.get("firstName"),
    lastName: form.get("lastName"),
    email: form.get("email"),
    phone: form.get("phone") ?? "",
    country: form.get("country") ?? "",
    password: form.get("password"),
    level: form.get("level") || undefined,
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Проверьте поля анкеты" }
  const d = parsed.data

  if (await tooMany(ip)) return { error: "Слишком много попыток подряд — попробуйте через час или напишите преподавателю" }

  const taken = await db.user.findFirst({ where: { email: { equals: d.email, mode: "insensitive" } }, select: { id: true } })
  if (taken) return { error: "С этим email уже есть кабинет. Войдите в него, и вы вернётесь к оплате.", needsLogin: true }

  const teacherId = await teacherProfileId()
  if (!teacherId) return { error: "Оплата временно недоступна — напишите преподавателю" }

  const level = PAY_LEVELS.find((l) => l.value === (d.level ?? ""))?.level ?? "ZERO"
  const user = await db.user.create({
    data: {
      email: d.email,
      name: `${d.firstName} ${d.lastName}`,
      hashedPassword: await bcrypt.hash(d.password, 12),
      role: "STUDENT",
      locale: "ru",
      studentProfile: {
        create: { firstName: d.firstName, lastName: d.lastName, phone: d.phone || null, currentLevel: level, teacherId },
      },
    },
    select: { id: true, studentProfile: { select: { id: true } } },
  })
  await recordConsent(user.id, plan, ip, userAgent).catch((e) => console.error("[purchase] consent", e))
  after(() => notifyTeachers("bookings", purchaseMessage("new", { name: `${d.firstName} ${d.lastName}`, email: d.email, phone: d.phone, country: d.country }, plan),
    user.studentProfile ? { label: "Открыть ученика", path: `/teacher/students/${user.studentProfile.id}` } : undefined))

  // Signed in now, so after paying the student comes back straight into the cabinet
  try {
    await signIn("credentials", { email: d.email, password: d.password, redirect: false })
  } catch (err) {
    if (!(err instanceof AuthError)) throw err
    console.error("[purchase] sign-in after sign-up failed", err.type)
  }
  redirect(plan.link)
}
