"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { updateOwnProfile } from "@/server/actions/students"

interface Profile {
  firstName: string
  lastName: string
  phone: string
  telegram: string
  whatsapp: string
  goals: string
}

const row = "flex justify-between gap-4 py-2 border-b border-[rgba(246,230,204,0.1)]"

/** Settings → «Мой профиль»: the student sees and corrects their own details (the e-mail they sign in with stays) */
export function StudentProfileEditor({ email, initial }: { email: string; initial: Profile }) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(initial)
  const [saving, setSaving] = useState(false)
  const set = (k: keyof Profile) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const res = await updateOwnProfile(form)
    setSaving(false)
    if (!res.success) return toast.error(res.error)
    toast.success("Данные сохранены")
    setEditing(false)
    router.refresh()
  }

  if (!editing) {
    return (
      <div className="space-y-3 text-sm">
        <div className={row}><span className="text-lx-muted">Имя</span><span className="font-medium text-lx-text text-end">{initial.firstName} {initial.lastName}</span></div>
        <div className={row}><span className="text-lx-muted">Email</span><span className="font-medium text-lx-text text-end break-all">{email}</span></div>
        <div className={row}><span className="text-lx-muted">Телефон</span><span className="font-medium text-lx-text text-end">{initial.phone || <span className="text-lx-muted">не указан</span>}</span></div>
        <div className={row}><span className="text-lx-muted">Telegram</span><span className="font-medium text-lx-text text-end">{initial.telegram || <span className="text-lx-muted">не указан</span>}</span></div>
        <div className={row}><span className="text-lx-muted">WhatsApp</span><span className="font-medium text-lx-text text-end">{initial.whatsapp || <span className="text-lx-muted">не указан</span>}</span></div>
        <button type="button" onClick={() => { setForm(initial); setEditing(true) }} className="lx-btn-ghost inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium" data-paw>
          <Pencil className="h-4 w-4" /> Изменить данные
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="p-first" className="text-lx-cream">Имя</Label>
          <Input id="p-first" value={form.firstName} onChange={set("firstName")} required maxLength={60} autoComplete="given-name" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="p-last" className="text-lx-cream">Фамилия</Label>
          <Input id="p-last" value={form.lastName} onChange={set("lastName")} maxLength={60} autoComplete="family-name" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="p-phone" className="text-lx-cream">Телефон</Label>
          <Input id="p-phone" type="tel" value={form.phone} onChange={set("phone")} maxLength={40} placeholder="+972 50 000 0000" autoComplete="tel" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="p-wa" className="text-lx-cream">WhatsApp</Label>
          <Input id="p-wa" type="tel" value={form.whatsapp} onChange={set("whatsapp")} maxLength={40} placeholder="если отличается от телефона" />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="p-tg" className="text-lx-cream">Telegram</Label>
          <Input id="p-tg" value={form.telegram} onChange={set("telegram")} maxLength={60} placeholder="@username" />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="p-goals" className="text-lx-cream">Цели обучения</Label>
          <textarea
            id="p-goals"
            rows={3}
            value={form.goals}
            onChange={set("goals")}
            maxLength={1000}
            placeholder="Например: свободно говорить с семьёй, сдать экзамен, читать новости…"
            className="w-full resize-y rounded-[14px] border border-[rgba(246,230,204,0.2)] bg-[rgba(4,31,36,0.55)] px-3.5 py-3 text-base text-lx-text placeholder:text-lx-muted/70 focus:border-[rgba(246,230,204,0.45)] focus:outline-none focus:ring-2 focus:ring-[rgba(223,189,145,0.25)] md:text-sm"
          />
        </div>
      </div>
      <p className="text-xs text-lx-muted">Email, с которым вы входите на сайт ({email}), здесь не меняется — для этого напишите преподавателю.</p>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => setEditing(false)} className="lx-btn-ghost inline-flex h-11 items-center rounded-full px-5 text-sm font-medium">Отмена</button>
        <Button type="submit" loading={saving} paw>Сохранить</Button>
      </div>
    </form>
  )
}
