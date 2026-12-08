"use client"

import { PASSWORD_MIN } from "@/lib/password"
import { useActionState, useState } from "react"
import Link from "next/link"
import { ArrowRight, Eye, EyeOff } from "lucide-react"
import { startPurchase, type PurchaseState } from "@/server/actions/purchase"
import { PAY_COUNTRIES, PAY_LEVELS, type PayPlanKey } from "@/lib/payments"

const field =
  "w-full rounded-xl border border-[rgba(245,233,213,0.22)] bg-[rgba(4,28,33,0.6)] px-4 py-3 text-body text-lx-text placeholder:text-[#8fb0aa] focus:border-[rgba(229,195,138,0.75)] focus:outline-none focus:ring-2 focus:ring-[rgba(229,195,138,0.28)]"
const label = "mb-1.5 block text-small font-medium text-lx-cream"
const star = <span className="text-[#E5C38A]">*</span>

/** The form before Morning's payment page: a new student fills in the cabinet details; everyone agrees to the terms */
export function PayForm({ plan, signedIn }: { plan: PayPlanKey; signedIn: { name: string; role: string } | null }) {
  const [state, action, pending] = useActionState<PurchaseState, FormData>(startPurchase.bind(null, plan), {})
  const [show, setShow] = useState(false)
  const isNew = !signedIn

  return (
    <form action={action} className="space-y-4">
      {signedIn && (
        <p className="rounded-xl border border-[rgba(229,195,138,0.25)] bg-[rgba(229,195,138,0.07)] px-4 py-3 text-[14.5px] text-lx-muted">
          Вы вошли как <b className="text-lx-text">{signedIn.name}</b>
          {signedIn.role === "STUDENT" ? " — пакет будет записан на ваш кабинет." : " (преподаватель). Анкета не нужна."}
        </p>
      )}

      {isNew && (
        <>
          {/* Only bots fill this in */}
          <div aria-hidden="true" className="absolute -start-[9999px] h-px w-px overflow-hidden">
            <label htmlFor="pay-website">Сайт</label>
            <input id="pay-website" name="website" tabIndex={-1} autoComplete="off" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pay-first" className={label}>Имя {star}</label>
              <input id="pay-first" name="firstName" required maxLength={60} className={field} autoComplete="given-name" />
            </div>
            <div>
              <label htmlFor="pay-last" className={label}>Фамилия {star}</label>
              <input id="pay-last" name="lastName" required maxLength={60} className={field} autoComplete="family-name" />
            </div>
          </div>
          <div>
            <label htmlFor="pay-email" className={label}>Email {star} <span className="font-normal text-lx-muted">— для входа в кабинет</span></label>
            <input id="pay-email" name="email" type="email" required maxLength={120} className={field} autoComplete="email" />
          </div>
          <div>
            <label htmlFor="pay-password" className={label}>Придумайте пароль {star} <span className="font-normal text-lx-muted">— минимум {PASSWORD_MIN} символов</span></label>
            <div className="relative">
              <input id="pay-password" name="password" type={show ? "text" : "password"} required minLength={PASSWORD_MIN} maxLength={100} className={`${field} pe-12`} autoComplete="new-password" />
              <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Скрыть пароль" : "Показать пароль"}
                className="absolute inset-y-0 end-0 flex w-12 items-center justify-center text-lx-muted hover:text-lx-text">
                {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pay-phone" className={label}>Телефон {star}</label>
              <input id="pay-phone" name="phone" type="tel" required maxLength={40} className={field} autoComplete="tel" placeholder="050 000 0000" />
            </div>
            <div>
              <label htmlFor="pay-country" className={label}>Страна {star}</label>
              <select id="pay-country" name="country" required className={field} defaultValue={PAY_COUNTRIES[0]} autoComplete="country-name">
                {PAY_COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="pay-level" className={label}>Уровень иврита <span className="font-normal text-lx-muted">— по желанию</span></label>
            <select id="pay-level" name="level" className={field} defaultValue="">
              {PAY_LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
          </div>
          <p className="text-[13.5px] text-lx-muted">
            Уже есть кабинет?{" "}
            <Link href={`/login?next=/pay/${plan}`} className="text-lx-sand underline underline-offset-2">Войдите</Link> — и вернётесь к оплате.
          </p>
        </>
      )}

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[rgba(245,233,213,0.18)] px-4 py-3 text-[14.5px] leading-relaxed text-lx-muted">
        <input type="checkbox" name="terms" required className="mt-1 h-4 w-4 shrink-0 accent-[#E5C38A]" />
        <span>
          Я прочитал(а) и принимаю{" "}
          <Link href="/terms" target="_blank" className="text-lx-sand underline underline-offset-2">условия покупки (תקנון)</Link>
          {isNew && <> и <Link href="/privacy" target="_blank" className="text-lx-sand underline underline-offset-2">политику конфиденциальности</Link></>}.
          {" "}Мне исполнилось 18 лет; за ребёнка оплачивает родитель. {star}
        </span>
      </label>

      {state.error && (
        <p role="alert" className="rounded-xl border border-[rgba(240,169,156,0.5)] bg-[rgba(240,169,156,0.08)] px-4 py-3 text-[14.5px] text-lx-text">
          {state.error}
          {state.needsLogin && (
            <> <Link href={`/login?next=/pay/${plan}`} className="text-lx-sand underline underline-offset-2">Войти</Link></>
          )}
        </p>
      )}

      <button type="submit" disabled={pending} className="lx-btn-sand flex h-[54px] w-full items-center justify-center gap-2 rounded-full px-4 text-body font-semibold disabled:opacity-70">
        {pending ? "Подождите…" : <>Перейти к оплате <ArrowRight className="h-5 w-5 shrink-0 rtl:-scale-x-100" /></>}
      </button>
    </form>
  )
}
