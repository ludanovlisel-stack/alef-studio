export const dynamic = "force-dynamic"

import { db } from "@/server/db"
import { LoginForm } from "./LoginForm"

export const metadata = { title: "Вход в личный кабинет" }

// «Нет аккаунта? Обратитесь к преподавателю»: the buttons lead to the real teacher's messengers (not the test cabinet's)
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  // Only back to a payment page: never to another site
  const back = typeof next === "string" && /^\/pay\/[a-z0-9]+$/.test(next) ? next : null
  const teacher = await db.teacherProfile.findFirst({
    where: { isDemo: false },
    orderBy: { user: { createdAt: "asc" } },
    select: { whatsapp: true, telegram: true },
  }).catch(() => null)
  const whatsapp = teacher?.whatsapp?.replace(/\D/g, "") || null
  const telegram = teacher?.telegram?.trim().replace(/^@/, "").replace(/^https?:\/\/t\.me\//, "") || null
  return <LoginForm contacts={{ whatsapp, telegram }} next={back} />
}
