export const dynamic = "force-dynamic"

import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, ShieldCheck } from "lucide-react"
import { auth } from "@/auth"
import { Logo } from "@/components/brand/Logo"
import { SceneBackdrop } from "@/components/brand/SceneBackdrop"
import { PayForm } from "@/components/pay/PayForm"
import { payPlan } from "@/lib/payments"

interface Props {
  params: Promise<{ plan: string }>
}

export async function generateMetadata({ params }: Props) {
  const plan = payPlan((await params).plan)
  return { title: plan ? `Оплата · ${plan.title}` : "Оплата", robots: { index: false } }
}

export default async function PayPage({ params }: Props) {
  const plan = payPlan((await params).plan)
  if (!plan) notFound()
  const session = await auth()
  const signedIn = session?.user ? { name: session.user.name ?? session.user.email ?? "", role: session.user.role } : null

  return (
    <div className="relative min-h-dvh text-lx-text">
      <SceneBackdrop variant="app" />
      <header className="relative z-10 flex items-center justify-between px-4 py-4 sm:px-8 sm:py-6">
        <Logo />
        <Link href="/#prices" className="lx-btn-ghost inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm">
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" /> К тарифам
        </Link>
      </header>
      <main className="relative z-10 mx-auto max-w-[620px] px-4 pb-16 sm:px-8">
        <article className="lx-glass lx-rim p-6 sm:p-9">
          <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-lx-sand">Оплата картой</p>
          <h1 className="mt-2 text-[32px] leading-tight text-lx-text sm:text-[38px]">{plan.title}</h1>
          <p className="mt-1 text-[15px] text-lx-muted">{plan.note}</p>
          <p className="mt-4 font-display text-[44px] font-semibold leading-none text-[#F5E9D5]">{plan.price} ₪</p>

          <ol className="mt-6 space-y-1.5 border-t border-[rgba(229,195,138,0.16)] pt-5 text-[14.5px] text-lx-muted">
            {signedIn?.role === "STUDENT" ? (
              <li>1. Отметьте согласие с условиями покупки.</li>
            ) : (
              <li>1. Заполните анкету — сразу появится ваш личный кабинет.</li>
            )}
            <li>2. Оплатите на защищённой странице Morning: картой, Bit, Apple Pay, Google Pay или PayPal.</li>
            <li>3. Квитанция придёт на почту, а преподаватель свяжется с вами, чтобы назначить урок.</li>
          </ol>

          <div className="mt-6">
            <PayForm plan={plan.key} signedIn={signedIn} />
          </div>

          <p className="mt-6 flex items-start gap-2 text-[13px] leading-relaxed text-lx-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-lx-sand" />
            Данные карты вы вводите только на странице оплаты Morning — сайт студии их не получает и не хранит.
          </p>
        </article>
      </main>
    </div>
  )
}
