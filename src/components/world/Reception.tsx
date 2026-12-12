"use client"

import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import Link from "next/link"
import { Check, CheckCircle2, ChevronRight, CircleAlert, CreditCard, Sparkles } from "lucide-react"
import { InquiryForm } from "@/components/home/InquiryForm"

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

type Tab = "prices" | "trial"

const OUTCOME: Record<string, string> = {
  sent: "Спасибо! Заявка отправлена — я свяжусь с вами в течение дня.",
  validation: "Укажите имя и способ связи, чтобы отправить заявку.",
  rate: "С этого устройства уже отправлено несколько заявок. Если нужно что-то добавить — напишите, пожалуйста, в мессенджер.",
  server: "Не получилось отправить заявку. Попробуйте ещё раз или напишите в мессенджер.",
}

const TRIAL = ["45 минут онлайн", "Знакомство и определение уровня", "Цели и план занятий", "Ни к чему не обязывает"]

/**
 * The reception of the island: the prices (with card payment where it is on) and the free trial lesson form.
 * The form is the site's own: it is sent to /api/inquiry as before and comes back here with its outcome.
 */
export function Reception({ prices, inquiry }: { prices: ReadonlyArray<WorldPrice>; inquiry: InquiryOutcome }) {
  const [tab, setTab] = useState<Tab>(inquiry ? "trial" : "prices")
  const tabs = useRef<Record<Tab, HTMLButtonElement | null>>({ prices: null, trial: null })

  // /prices#trial (the island's «Бесплатное пробное занятие», «Записаться» in the other rooms) opens the form
  useEffect(() => {
    const fromHash = () => { if (window.location.hash === "#trial") setTab("trial") }
    fromHash()
    window.addEventListener("hashchange", fromHash)
    return () => window.removeEventListener("hashchange", fromHash)
  }, [])

  const choose = (t: Tab, focus = false) => {
    setTab(t)
    window.history.replaceState(window.history.state, "", t === "trial" ? "/prices#trial" : "/prices")
    if (focus) tabs.current[t]?.focus()
  }
  const onKeys = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return
    e.preventDefault()
    choose(tab === "prices" ? "trial" : "prices", true)
  }

  const sent = inquiry === "sent"
  const message = inquiry ? OUTCOME[inquiry] ?? OUTCOME.server : null

  return (
    <>
      <h2 id="jw-reception-title" className="jw-shop-title" tabIndex={-1}>Стоимость и запись</h2>
      <p className="jw-shop-lead">Все занятия — онлайн, 60 минут. Сколько раз в неделю заниматься — решаете вы.</p>

      <div className="jw-tabs" role="tablist" aria-label="Приёмная" onKeyDown={onKeys}>
        {(["prices", "trial"] as const).map((t) => (
          <button
            key={t}
            ref={(el) => { tabs.current[t] = el }}
            type="button"
            role="tab"
            id={`jw-tab-${t}`}
            aria-controls={`jw-tabpanel-${t}`}
            aria-selected={tab === t}
            tabIndex={tab === t ? 0 : -1}
            className="jw-tab"
            onClick={() => choose(t)}
          >
            {t === "prices" ? "Стоимость" : "Бесплатное пробное"}
          </button>
        ))}
      </div>

      {tab === "prices" ? (
        <div id="jw-tabpanel-prices" role="tabpanel" aria-labelledby="jw-tab-prices" className="jw-tabpanel">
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
                      <button type="button" className="jw-link" onClick={() => choose("trial")}>или сначала бесплатное занятие</button>
                    </>
                  ) : (
                    <button type="button" className="jw-btn" onClick={() => choose("trial")} aria-label={`Записаться: ${p.title}`}>
                      Записаться
                    </button>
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
      ) : (
        <div id="jw-tabpanel-trial" role="tabpanel" aria-labelledby="jw-tab-trial" className="jw-tabpanel">
          <ul className="jw-trial">
            {TRIAL.map((t) => <li key={t}><Check aria-hidden="true" /> {t}</li>)}
          </ul>
          {message && (
            <p role="status" className="jw-outcome" data-ok={sent ? "" : undefined}>
              {sent ? <CheckCircle2 aria-hidden="true" /> : <CircleAlert aria-hidden="true" />}
              {message}
            </p>
          )}
          {!sent && (
            <div className="jw-form">
              <InquiryForm idPrefix="rcp" returnTo="/prices" />
            </div>
          )}
        </div>
      )}
    </>
  )
}
