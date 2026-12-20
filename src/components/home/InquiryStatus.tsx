"use client"

import { CheckCircle2, MessageCircle } from "lucide-react"
import { useInquiryOutcome } from "./useInquiryOutcome"

/** The line above the home page's contact form after it was sent: thanks, or what went wrong */
export function InquiryStatus() {
  const outcome = useInquiryOutcome()
  if (!outcome) return null
  const sent = outcome === "sent"
  return (
    <p role="status" className={`mb-6 flex items-start gap-3 rounded-card border px-4 py-3 text-body ${sent ? "border-success/45 bg-success/8" : "border-danger/50 bg-danger/8"}`}>
      {sent ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-lx-success" /> : <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-lx-coral" />}
      {sent
        ? "Спасибо! Заявка отправлена — я свяжусь с вами в течение дня."
        : outcome === "validation" ? "Укажите имя и способ связи, чтобы отправить заявку."
        : outcome === "rate" ? "С этого устройства уже отправлено несколько заявок. Если нужно что-то добавить — напишите, пожалуйста, в мессенджер." : "Не получилось отправить заявку. Попробуйте ещё раз или напишите в мессенджер."}
    </p>
  )
}
