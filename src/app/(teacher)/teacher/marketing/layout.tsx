import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { getMarketingSettings, marketingOwner } from "@/server/services/marketing"
import { MarketingTabs } from "@/components/marketing/MarketingTabs"
import { StopButton } from "@/components/marketing/StopButton"

export const dynamic = "force-dynamic"
export const metadata = { title: "Маркетинг и продвижение" }

const MODE_LABEL = { manual: "ручной", semi: "полуавтоматический", auto: "автоматический" } as const

// Turned off at the owner's request (6 Dec 2026): the section is hidden, its data is kept.
// Set to true to turn it back on (and return the menu link in nav-config.ts).
const MARKETING_ON = false

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  if (!MARKETING_ON) redirect("/teacher")
  const owner = await marketingOwner()
  if (!owner) {
    const session = await auth()
    if (session?.user?.role !== "TEACHER") redirect("/login")
    // The demo cabinet: real requests and marketing data are not shown here
    return (
      <div className="p-6">
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Маркетинг и продвижение</h1>
        <p className="text-muted-foreground mt-2">Этот раздел доступен только владельцу студии.</p>
      </div>
    )
  }
  const s = await getMarketingSettings()
  return (
    <div className="p-4 md:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Маркетинг и продвижение</h1>
          <p className="text-muted-foreground text-small mt-1">
            Режим: <b className="text-foreground">{MODE_LABEL[s.mode]}</b> · Бюджет: <b className="text-foreground">0 ₪ (только бесплатные способы)</b>
          </p>
        </div>
        <StopButton stopped={s.stopped} />
      </div>
      {s.stopped && (
        <div className="rounded-card border border-[rgba(255,194,183,0.45)] bg-[rgba(170,74,62,0.25)] px-4 py-3 text-small">
          Все автоматизации остановлены: ИИ не вызывается, очередь на паузе, ничего не публикуется. Ручная работа с разделом доступна.
        </div>
      )}
      <MarketingTabs />
      {children}
    </div>
  )
}
