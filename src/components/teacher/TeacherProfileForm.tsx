"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { updateTeacherProfile } from "@/server/actions/teacher"

interface Props {
  teacherId: string
  initialData: {
    phone: string
    telegram: string
    whatsapp: string
    website: string
    meetLink: string
    bio: string
    timezone: string
    currency: string
  }
}

export default function TeacherProfileForm({ teacherId, initialData }: Props) {
  const [isPending, startTransition] = useTransition()

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const result = await updateTeacherProfile(teacherId, fd)
      if (result.success) toast.success("Профиль сохранён")
      else toast.error(result.error)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 bg-card border border-border rounded-card p-5">
      <div>
        <Label htmlFor="phone">Телефон</Label>
        <Input id="phone" name="phone" defaultValue={initialData.phone} className="mt-1.5" placeholder="+972 50 000 0000" />
      </div>
      <div>
        <Label htmlFor="telegram">Telegram</Label>
        <Input id="telegram" name="telegram" defaultValue={initialData.telegram} className="mt-1.5" placeholder="@username" />
      </div>
      <div>
        <Label htmlFor="whatsapp">WhatsApp</Label>
        <Input id="whatsapp" name="whatsapp" defaultValue={initialData.whatsapp} className="mt-1.5" placeholder="+972 50 000 0000" />
      </div>
      <div>
        <Label htmlFor="meetLink">Постоянная ссылка на урок</Label>
        <Input id="meetLink" name="meetLink" type="url" defaultValue={initialData.meetLink} className="mt-1.5" placeholder="https://zoom.us/j/... или https://meet.google.com/..." />
        <p className="mt-1.5 text-label text-muted-foreground">Zoom или Google Meet. Ученик увидит кнопку «Перейти на урок» за 15 минут до начала. Оставьте пустым — кнопки не будет.</p>
      </div>
      <div>
        <Label htmlFor="website">Сайт</Label>
        <Input id="website" name="website" defaultValue={initialData.website} className="mt-1.5" placeholder="https://..." />
      </div>
      <div>
        <Label htmlFor="bio">О себе</Label>
        <textarea
          id="bio"
          name="bio"
          defaultValue={initialData.bio}
          rows={4}
          className="mt-1.5 w-full rounded-chip border border-input bg-background px-3 py-2 text-small resize-none focus:outline-none focus:ring-2 focus:ring-ring"
          placeholder="Опыт преподавания, образование, подход к обучению..."
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="timezone">Часовой пояс</Label>
          <select
            id="timezone"
            name="timezone"
            defaultValue={initialData.timezone}
            className="mt-1.5 w-full rounded-chip border border-input bg-background px-3 py-2 text-small focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="Asia/Jerusalem">Израиль (UTC+2/3)</option>
            <option value="Europe/Moscow">Москва (UTC+3)</option>
            <option value="Europe/Kiev">Киев (UTC+2/3)</option>
            <option value="America/New_York">Нью-Йорк (UTC-5/4)</option>
            <option value="America/Los_Angeles">Лос-Анджелес (UTC-8/7)</option>
          </select>
        </div>
        <div>
          <Label htmlFor="currency">Валюта</Label>
          <select
            id="currency"
            name="currency"
            defaultValue={initialData.currency}
            className="mt-1.5 w-full rounded-chip border border-input bg-background px-3 py-2 text-small focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="ILS">ILS (шекель)</option>
            <option value="USD">USD (доллар)</option>
            <option value="EUR">EUR (евро)</option>
            <option value="RUB">RUB (рубль)</option>
          </select>
        </div>
      </div>
      <div className="pt-1">
        <Button type="submit" disabled={isPending}>
          {isPending ? <Loader2 className="w-4 h-4 me-2 animate-spin" /> : null}
          Сохранить профиль
        </Button>
      </div>
    </form>
  )
}
