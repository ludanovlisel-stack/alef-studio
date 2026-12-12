"use client"

import Link from "next/link"
import { Check, ChevronRight, CreditCard, Sparkles } from "lucide-react"

export type WorldPrice = {
  title: string
  subtitle: string
  price: string
  perLesson: string
  badge: string | null
  highlight: boolean
  features: string[]
  /** the card-payment page of the plan, when card payment is on */
  pay: string | null
}

/** What the trial-lesson form said after sending: "sent", or the error code of /api/inquiry */
export type InquiryOutcome = "sent" | "validation" | "rate" | "server" | (string & {}) | null

/**
 * The reception of the studio: the prices, with card payment where it is on.
 * «Записаться» goes on to the room for signing up (the free trial lesson form).
 */
export function Reception({ prices, onTrial }: { prices: ReadonlyArray<WorldPrice>; onTrial: () => void }) {
  return (
    <>
      <h2 id="jw-reception-title" className="jw-shop-title" tabIndex={-1}>Стоимость занятий</h2>
      <p className="jw-shop-lead">Все занятия — онлайн, 60 минут. Сколько раз в неделю заниматься — решаете вы.</p>
      <div className="jw-tabpanel">
          <p className="jw-free">
            <Sparkles aria-hidden="true" />
            <span><b>Первое занятие — бесплатно.</b> 45 минут: знакомство, диагностика уровня и план.</span>
          </p>
          <ul className="jw-plans">
            {prices.map((p) => (
              <li key={p.title} className="jw-plan" data-highlight={p.highlight ? "" : undefined}>
                <div className="jw-plan-head">
                  <h3>{p.title}</h3>
                  {p.badge && <span className="jw-plan-badge">{p.badge}</span>}
                </div>
                <p className="jw-plan-price">
                  <b>{p.price}<i className="jw-cur">₪</i></b> <span>{p.perLesson}</span>
                </p>
                <details className="jw-plan-more">
                  <summary>Что входит <ChevronRight aria-hidden="true" /></summary>
                  <p>{p.subtitle}</p>
                  <ul>
                    {p.features.map((f) => <li key={f}><Check aria-hidden="true" /> {f}</li>)}
                  </ul>
                </details>
                <div className="jw-plan-actions">
                  {p.pay ? (
                    <>
                      <Link className="jw-btn" href={p.pay}>
                        <CreditCard aria-hidden="true" /> Оплатить картой
                      </Link>
                      <Link className="jw-link" href="/trial" onClick={(e) => { e.preventDefault(); onTrial() }}>или сначала бесплатное занятие</Link>
                    </>
                  ) : (
                    <Link className="jw-btn" href="/trial" onClick={(e) => { e.preventDefault(); onTrial() }} aria-label={`Записаться: ${p.title}`}>
                      Записаться
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <p className="jw-note">
            Пакет из 10 занятий действует 3 месяца, из 20 занятий — 6 месяцев. Темп освоения уровня зависит от начальной подготовки,
            частоты занятий и самостоятельной практики.
          </p>
      </div>
    </>
  )
}
