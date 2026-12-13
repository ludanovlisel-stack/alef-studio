"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight, CircleAlert } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { fieldClass, Select } from "@/components/ui/input"
import { CONTACT_METHODS, cleanContact, type ContactMethod } from "@/lib/inquiry-contact"

const PHONE_METHODS = new Set<ContactMethod>(["whatsapp", "phone"])

const ORIGIN_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "ref"] as const

// The shared field look (design-system/MASTER.md), a little taller on the home page
const field = cn(fieldClass, "h-12 text-body")

/**
 * The trial-lesson request: a name and one way to reach the visitor; level and goal are optional.
 * A plain form POST to /api/inquiry: it works without scripts, and the thank-you appears only after the server saved it.
 */
export function InquiryForm({ idPrefix = "inq", returnTo, kind = "lesson" }: { idPrefix?: string; returnTo?: "/trial" | "/translations"; kind?: "lesson" | "translation" } = {}) {
  const translation = kind === "translation"
  const id = (name: string) => `${idPrefix}-${name}`
  const [method, setMethod] = useState<ContactMethod>("whatsapp")
  const [contact, setContact] = useState("")
  const [touched, setTouched] = useState(false)
  const [sending, setSending] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  // Where the visitor came from (the first page of the visit): utm_* from the link and the referring site. No cookies.
  useEffect(() => {
    try {
      let o = JSON.parse(sessionStorage.getItem("lx_origin") ?? "null") as Record<string, string> | null
      if (!o) {
        const q = new URLSearchParams(window.location.search)
        o = { utm_source: q.get("utm_source") ?? "", utm_medium: q.get("utm_medium") ?? "", utm_campaign: q.get("utm_campaign") ?? "", ref: document.referrer ?? "" }
        sessionStorage.setItem("lx_origin", JSON.stringify(o))
      }
      for (const k of ORIGIN_FIELDS) {
        const input = formRef.current?.elements.namedItem(k)
        if (input instanceof HTMLInputElement) input.value = (o[k] ?? "").slice(0, 500)
      }
    } catch {}
  }, [])
  const m = CONTACT_METHODS.find((x) => x.key === method)!
  const contactOk = !!cleanContact(method, contact)
  const showError = touched && contact.trim() !== "" && !contactOk

  return (
    <form
      ref={formRef}
      action="/api/inquiry"
      method="POST"
      className="space-y-5 text-start"
      onSubmit={(e) => {
        if (!contactOk) { e.preventDefault(); setTouched(true); document.getElementById(id("contact"))?.focus(); return }
        setSending(true)
      }}
    >
      {/* Only bots fill this in */}
      <div aria-hidden="true" className="absolute -start-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={id("website")}>Сайт</label>
        <input id={id("website")} name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {ORIGIN_FIELDS.map((k) => <input key={k} type="hidden" name={k} defaultValue="" />)}
      {returnTo && <input type="hidden" name="return_to" value={returnTo} />}
      {translation && <input type="hidden" name="kind" value="translation" />}

      <div>
        <label htmlFor={id("name")} className="mb-1.5 block text-small font-medium text-lx-cream">Как к вам обращаться <span className="text-lx-sand">*</span></label>
        <input id={id("name")} name="name" required maxLength={100} className={field} placeholder="Имя" autoComplete="name" />
      </div>

      <fieldset>
        <legend className="mb-2 block text-small font-medium text-lx-cream">Где вам удобнее получить ответ <span className="text-lx-sand">*</span></legend>
        <input type="hidden" name="contactMethod" value={method} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Способ связи">
          {CONTACT_METHODS.map((x) => (
            <button
              key={x.key}
              type="button"
              role="radio"
              aria-checked={method === x.key}
              onClick={() => {
                // A value that does not fit the new way of contact is cleared (an e-mail is not a Telegram name);
                // a phone number stays between WhatsApp and Телефон, even half-typed
                const bothPhones = PHONE_METHODS.has(method) && PHONE_METHODS.has(x.key)
                if (x.key !== method && !bothPhones && !cleanContact(x.key, contact)) setContact("")
                setMethod(x.key)
                setTouched(false)
              }}
              className={cn(
                "ds-press h-11 rounded-card border text-body",
                method === x.key ? "border-lx-sand bg-lx-sand/14 text-lx-text" : "border-lx-cream/18 text-lx-muted hover:text-lx-text",
              )}
            >
              {x.label}
            </button>
          ))}
        </div>
        <label htmlFor={id("contact")} className="mb-1.5 mt-4 block text-small font-medium text-lx-cream">{m.field}</label>
        <input
          id={id("contact")}
          name="contact"
          required
          maxLength={120}
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          onBlur={() => setTouched(true)}
          type={method === "email" ? "email" : method === "telegram" ? "text" : "tel"}
          inputMode={m.inputMode}
          autoComplete={m.autoComplete}
          placeholder={m.placeholder}
          aria-invalid={showError || undefined}
          aria-describedby={id("contact-hint")}
          className={cn(field, showError && "border-danger")}
        />
        <p id={id("contact-hint")} aria-live="polite" className={cn("mt-1.5 flex items-start gap-1.5 text-small", showError ? "text-danger" : "text-lx-muted")}>
          {showError && <CircleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />}
          {showError
            ? method === "email" ? "Проверьте адрес почты" : method === "telegram" ? "Укажите ник (например, @username) или номер" : "Укажите номер полностью, с кодом страны или с 0"
            : "Достаточно одного способа связи."}
        </p>
      </fieldset>

      {translation ? (
        <div>
          <label htmlFor={id("goals")} className="mb-1.5 block text-small font-medium text-lx-cream">Что нужно перевести <span className="font-normal text-lx-muted">— по желанию</span></label>
          <textarea id={id("goals")} name="goals" maxLength={2000} rows={3} className={cn(fieldClass, "min-h-24 py-3 text-body")} placeholder="Например: диплом и приложение, с русского на иврит, нужно к 20-му числу" />
        </div>
      ) : (
      <div className="grid gap-5">
        <div>
          <label htmlFor={id("level")} className="mb-1.5 block text-small font-medium text-lx-cream">Уровень иврита <span className="font-normal text-lx-muted">— по желанию</span></label>
          <Select id={id("level")} name="level" className="h-12 text-body" defaultValue="">
            <option value="">Не знаю / определим на занятии</option>
            <option value="zero">С нуля — не знаю ни одной буквы</option>
            <option value="alef">Знаю алфавит, немного читаю</option>
            <option value="bet">Понимаю простые тексты</option>
            <option value="gimel">Могу общаться на бытовые темы</option>
            <option value="exam">Готовлюсь к YAEL / YAELNET</option>
            <option value="ребёнок (от 6 лет)">Записываю ребёнка (от 6 лет)</option>
          </Select>
        </div>
        <div>
          <label htmlFor={id("goals")} className="mb-1.5 block text-small font-medium text-lx-cream">Цель обучения <span className="font-normal text-lx-muted">— по желанию</span></label>
          <input id={id("goals")} name="goals" maxLength={2000} className={field} placeholder="Например: работа, учёба, жизнь в Израиле" />
        </div>
      </div>
      )}

      <Button type="submit" paw size="xl" loading={sending} className="h-auto min-h-14 w-full whitespace-normal px-4 py-3 text-center">
        {sending ? "Отправляем…" : <>{translation ? "Отправить заявку на перевод" : "Записаться на бесплатное занятие"} <ArrowRight className="rtl:-scale-x-100" /></>}
      </Button>
      <p className="text-center text-small leading-relaxed text-lx-muted">
        Отправляя заявку, вы соглашаетесь с{" "}
        <Link href="/privacy" className="underline underline-offset-2 hover:text-lx-text">политикой конфиденциальности</Link>.
        Данные нужны только для того, чтобы связаться с вами.
      </p>
    </form>
  )
}
