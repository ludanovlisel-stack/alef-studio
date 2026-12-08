"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { updateMarketingSettings } from "@/server/actions/marketing"
import type { MarketingSettings } from "@/lib/marketing"
import { fieldClass } from "@/components/ui/input"

const field = `${fieldClass} py-2.5`

const MODES = [
  { key: "manual", label: "Ручной", hint: "ИИ только предлагает, когда вы попросите. Ничего не делается само." },
  { key: "semi", label: "Полуавтоматический (рекомендуется)", hint: "Система сама готовит черновики; публикуется только то, что вы утвердили." },
  { key: "auto", label: "Автоматический", hint: "Утверждённые публикации выходят по расписанию без вашего нажатия (когда подключим Facebook). Расходы, удаление и новые разрешения — всегда только с вашего согласия." },
] as const

export function SettingsForm({ initial }: { initial: MarketingSettings }) {
  const [s, setS] = useState(initial)
  const [pending, start] = useTransition()
  const mixSum = s.mix.useful + s.mix.expert + s.mix.promo

  function save() {
    if (mixSum !== 100) return toast.error(`Сумма долей контента должна быть 100%, сейчас ${mixSum}%`)
    start(async () => {
      const res = await updateMarketingSettings(s)
      if (res.success) toast.success(res.message)
      else toast.error(res.error)
    })
  }

  const num = (v: string) => Number(v.replace(/\D/g, "")) || 0

  return (
    <div className="space-y-5">
      <section className="lx-glass lx-rim rounded-2xl p-4 md:p-5 space-y-3">
        <h2 className="font-semibold">Режим работы</h2>
        {MODES.map((m) => (
          <label key={m.key} className="flex items-start gap-3 cursor-pointer">
            <input type="radio" name="mode" className="mt-1" checked={s.mode === m.key} onChange={() => setS({ ...s, mode: m.key })} />
            <span><b>{m.label}</b><br /><span className="text-sm text-muted-foreground">{m.hint}</span></span>
          </label>
        ))}
        <div className="pt-2 space-y-2 text-sm">
          <div className="text-muted-foreground">Что можно делать без вашего нажатия:</div>
          <label className="flex items-center gap-2"><input type="checkbox" checked={s.auto.generateDrafts} onChange={(e) => setS({ ...s, auto: { ...s.auto, generateDrafts: e.target.checked } })} /> Готовить черновики публикаций по плану</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={s.auto.weeklyReport} onChange={(e) => setS({ ...s, auto: { ...s.auto, weeklyReport: e.target.checked } })} /> Присылать недельную сводку в Telegram</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={s.auto.publishApproved} onChange={(e) => setS({ ...s, auto: { ...s.auto, publishApproved: e.target.checked } })} /> Публиковать утверждённое по расписанию (только в автоматическом режиме)</label>
        </div>
        <div className="flex items-center gap-2 text-sm rounded-xl border px-3 py-2">
          <Lock className="h-4 w-4 shrink-0" /> Нулевой бюджет включён всегда: платная реклама, платные сервисы и платные тарифы заблокированы.
        </div>
      </section>

      <section className="lx-glass lx-rim rounded-2xl p-4 md:p-5 space-y-3">
        <h2 className="font-semibold">Цели и план</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm space-y-1 block">Цель: новых учеников<input className={field} inputMode="numeric" value={s.goalStudents} onChange={(e) => setS({ ...s, goalStudents: num(e.target.value) })} /></label>
          <label className="text-sm space-y-1 block">Публикаций в неделю<input className={field} inputMode="numeric" value={s.postsPerWeek} onChange={(e) => setS({ ...s, postsPerWeek: num(e.target.value) })} /></label>
        </div>
        <div className="text-sm">Доли контента, % (сумма {mixSum}%{mixSum !== 100 && <span className="text-red-400"> — должно быть 100</span>})</div>
        <div className="grid gap-3 grid-cols-3">
          <label className="text-xs space-y-1 block">Полезное<input className={field} inputMode="numeric" value={s.mix.useful} onChange={(e) => setS({ ...s, mix: { ...s.mix, useful: num(e.target.value) } })} /></label>
          <label className="text-xs space-y-1 block">Экспертное<input className={field} inputMode="numeric" value={s.mix.expert} onChange={(e) => setS({ ...s, mix: { ...s.mix, expert: num(e.target.value) } })} /></label>
          <label className="text-xs space-y-1 block">О студии<input className={field} inputMode="numeric" value={s.mix.promo} onChange={(e) => setS({ ...s, mix: { ...s.mix, promo: num(e.target.value) } })} /></label>
        </div>
      </section>

      <section className="lx-glass lx-rim rounded-2xl p-4 md:p-5 space-y-3">
        <h2 className="font-semibold">О студии (для ИИ)</h2>
        <p className="text-xs text-muted-foreground">ИИ пишет только на основе этих текстов. Без данных учеников и без выдуманных фактов.</p>
        <label className="text-sm space-y-1 block">Кто мы<textarea className={`${field} min-h-[80px]`} value={s.brand.about} maxLength={1500} onChange={(e) => setS({ ...s, brand: { ...s.brand, about: e.target.value } })} /></label>
        <label className="text-sm space-y-1 block">Предложение<textarea className={`${field} min-h-[60px]`} value={s.brand.offer} maxLength={800} onChange={(e) => setS({ ...s, brand: { ...s.brand, offer: e.target.value } })} /></label>
        <label className="text-sm space-y-1 block">Тон<input className={field} value={s.brand.tone} maxLength={400} onChange={(e) => setS({ ...s, brand: { ...s.brand, tone: e.target.value } })} /></label>
        <label className="text-sm space-y-1 block">Ссылка в публикациях<input className={field} value={s.ctaLink} maxLength={300} onChange={(e) => setS({ ...s, ctaLink: e.target.value })} /></label>
      </section>

      <section className="lx-glass lx-rim rounded-2xl p-4 md:p-5 space-y-3">
        <h2 className="font-semibold">ИИ</h2>
        <label className="flex items-center gap-2 text-sm"><input type="radio" checked={s.aiProvider === "gemini"} onChange={() => setS({ ...s, aiProvider: "gemini" })} /> Gemini, бесплатный тариф</label>
        <label className="flex items-center gap-2 text-sm"><input type="radio" checked={s.aiProvider === "none"} onChange={() => setS({ ...s, aiProvider: "none" })} /> Без ИИ (только шаблоны)</label>
        <label className="text-sm space-y-1 block max-w-xs">Не больше запросов в день<input className={field} inputMode="numeric" value={s.aiDailyLimit} onChange={(e) => setS({ ...s, aiDailyLimit: num(e.target.value) })} /></label>
        <p className="text-xs text-muted-foreground">ChatGPT и Claude (ваши платные ключи) для маркетинга не используются.</p>
      </section>

      <Button onClick={save} loading={pending} size="lg">Сохранить настройки</Button>
    </div>
  )
}
