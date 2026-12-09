import { CheckCircle2 } from "lucide-react"
import { aiUsageToday, GEMINI_MODEL, geminiConfigured, getMarketingSettings, marketingOwner } from "@/server/services/marketing"
import { SettingsForm } from "@/components/marketing/SettingsForm"

export default async function MarketingSettingsPage() {
  if (!(await marketingOwner())) return null
  const [s, usage] = await Promise.all([getMarketingSettings(), aiUsageToday()])
  const ready = geminiConfigured()
  return (
    <div className="space-y-5">
      <section className="lx-glass lx-rim rounded-card p-4 md:p-5 space-y-3">
        <h2 className="font-semibold">Подключение бесплатного ИИ (Gemini)</h2>
        {ready ? (
          <p className="text-small flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Ключ подключён. Модель: {GEMINI_MODEL}. Сегодня запросов: {usage.requests} из {s.aiDailyLimit}.
          </p>
        ) : (
          <ol className="list-decimal ms-5 space-y-1.5 text-small">
            <li>Откройте <a className="underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">aistudio.google.com/apikey</a> и войдите в свой Google-аккаунт.</li>
            <li>Нажмите «Create API key» (Создать ключ). Если спросит проект — выберите любой или создайте новый.</li>
            <li><b>Не подключайте оплату (Billing) в Google.</b> Без неё ключ остаётся бесплатным, а при исчерпании лимита просто ждёт следующего дня.</li>
            <li>Скопируйте ключ. Никому его не пересылайте, в том числе в чат.</li>
            <li>Откройте vercel.com → проект сайта → Settings → Environment Variables → Add. Name: <code>GEMINI_API_KEY</code>, Value: ваш ключ, Environments: Production. Нажмите Save.</li>
            <li>Напишите мне «ключ добавлен» — я перевыложу сайт, и ИИ заработает.</li>
          </ol>
        )}
        <p className="text-label text-muted-foreground">
          На бесплатном тарифе Google может использовать запросы для улучшения своих продуктов. Поэтому туда уходят только публичные тексты о студии, без данных учеников; e-mail и телефоны в ваших вопросах скрываются автоматически.
        </p>
      </section>
      <SettingsForm initial={s} />
    </div>
  )
}
