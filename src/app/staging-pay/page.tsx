import Link from "next/link"
import { notFound } from "next/navigation"
import { PAY_PLANS, type PayPlanKey } from "@/lib/payments"
import { isStaging } from "@/lib/stage"

export const dynamic = "force-dynamic"
export const metadata = { title: "Тестовая оплата", robots: { index: false, follow: false } }

/**
 * Only on the test copy: stands in for Morning's payment page, so the way to payment can be checked
 * without any charge. The real site never shows it (404).
 */
export default async function StagingPay({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  if (!isStaging()) notFound()
  const key = (await searchParams).plan
  const plan = key && key in PAY_PLANS ? PAY_PLANS[key as PayPlanKey] : null

  return (
    <main className="mx-auto flex min-h-[80vh] max-w-xl flex-col justify-center gap-5 p-6 text-lx-text">
      <p className="text-sm uppercase tracking-[0.14em] text-lx-sand">Тестовая версия</p>
      <h1 className="text-[36px] leading-tight">Здесь была бы страница оплаты Morning</h1>
      {plan ? (
        <p className="text-[16px] text-lx-cream">
          {plan.title} — {plan.price} ₪. На настоящем сайте ученик сейчас ушёл бы на страницу Morning и ввёл там карту.
          Здесь ничего не списывается.
        </p>
      ) : (
        <p className="text-[16px] text-lx-cream">Тариф не найден.</p>
      )}
      <p className="text-[14px] text-lx-muted">
        Сайт не получает от Morning ответ, прошла ли оплата. Кабинет ученика создаётся ещё до оплаты, на прошлом шаге.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/student" className="lx-btn-sand inline-flex h-12 items-center rounded-full px-6 text-[15px] font-semibold">Как будто оплатил — в кабинет</Link>
        <Link href={plan ? `/pay/${plan.key}` : "/"} className="lx-btn-ghost inline-flex h-12 items-center rounded-full px-6 text-[15px]">Отмена — назад к оплате</Link>
      </div>
    </main>
  )
}
