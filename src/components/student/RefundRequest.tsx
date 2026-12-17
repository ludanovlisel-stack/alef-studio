"use client"

import { useState } from "react"
import Link from "next/link"
import { CheckCircle2, Wallet } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input, Select, Textarea } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PAY_PLANS } from "@/lib/payments"
import { requestRefund } from "@/server/actions/refund"

/**
 * «Возврат средств» in the student's settings: a short form that sends the teacher a dated request.
 * The money itself goes back through Morning, where the student paid; the site does not move it.
 */
export function RefundRequest({ initial }: { initial: { purchase: string; paidOn: string } | null }) {
  const today = new Date().toISOString().slice(0, 10)
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ purchase: initial?.purchase ?? "", paidOn: initial?.paidOn ?? "", reason: "" })
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const res = await requestRefund(form)
    setSaving(false)
    if (!res.success) { toast.error(res.error); return }
    setSent(true)
    setOpen(false)
  }

  return (
    <div className="lx-glass lx-rim p-5 sm:p-6 mb-4">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-11 h-11 shrink-0 rounded-card border border-lx-cream/25 bg-lx-deep/50 flex items-center justify-center">
          <Wallet className="w-5 h-5 text-lx-sand" strokeWidth={1.5} />
        </div>
        <h2 className="text-title font-normal leading-tight text-lx-text">Возврат средств</h2>
      </div>

      {sent ? (
        <p className="flex items-start gap-2 text-small text-lx-text" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-lx-sand" />
          <span>
            Просьба отправлена преподавателю. Она сохранилась в ваших{" "}
            <Link href="/student/messages" className="underline underline-offset-2 hover:text-lx-sand">сообщениях</Link> — ответ придёт туда же.
          </span>
        </p>
      ) : !open ? (
        <>
          <p className="text-small text-lx-muted">
            От покупки через сайт можно отказаться в течение 14 дней со дня оплаты. Проведённые уроки не возвращаются;
            деньги приходят тем же способом, которым вы платили.{" "}
            <Link href="/terms" className="underline underline-offset-2 hover:text-lx-sand">Подробные условия</Link>
          </p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="ds-press lx-btn-ghost mt-4 inline-flex h-11 items-center gap-2 rounded-full px-5 text-small font-medium"
          >
            <Wallet className="h-4 w-4" /> Возврат средств
          </button>
        </>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="rf-what" className="text-lx-cream">Что вы покупали</Label>
              <Select id="rf-what" value={form.purchase} onChange={set("purchase")} required>
                <option value="" disabled>Выберите</option>
                {Object.values(PAY_PLANS).map((p) => <option key={p.key} value={p.key}>{p.title} — {p.price} ₪</option>)}
                <option value="other">Другое</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rf-date" className="text-lx-cream">Дата оплаты</Label>
              <Input id="rf-date" type="date" value={form.paidOn} onChange={set("paidOn")} max={today} required />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="rf-why" className="text-lx-cream">Причина <span className="text-lx-muted">(необязательно)</span></Label>
              <Textarea id="rf-why" rows={3} value={form.reason} onChange={set("reason")} maxLength={1000} />
            </div>
          </div>
          <p className="text-label text-lx-muted">
            Преподаватель получит просьбу сразу и ответит вам в «Сообщениях»: сколько и когда вернётся.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="ds-press lx-btn-ghost inline-flex h-11 items-center rounded-full px-5 text-small font-medium">Отмена</button>
            <Button type="submit" loading={saving}>Отправить просьбу</Button>
          </div>
        </form>
      )}
    </div>
  )
}
