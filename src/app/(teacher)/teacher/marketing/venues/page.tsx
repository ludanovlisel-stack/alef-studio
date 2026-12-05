import { db } from "@/server/db"
import { marketingOwner } from "@/server/services/marketing"
import { venueWaitDays } from "@/lib/marketing"
import { VenuesBoard } from "@/components/marketing/VenuesBoard"

export default async function MarketingVenuesPage() {
  if (!(await marketingOwner())) return null
  const list = await db.promoVenue.findMany({ orderBy: [{ lastPostedAt: { sort: "asc", nulls: "first" } }, { name: "asc" }] })
  return (
    <VenuesBoard
      venues={list.map((v) => ({
        id: v.id, name: v.name, url: v.url, category: v.category, language: v.language, geo: v.geo, rules: v.rules, cost: v.cost,
        minDaysApart: v.minDaysApart, lastPostedAt: v.lastPostedAt?.toISOString() ?? null, waitDays: venueWaitDays(v.lastPostedAt, v.minDaysApart),
        leads: v.leads, adText: v.adText, note: v.note, active: v.active,
      }))}
    />
  )
}
