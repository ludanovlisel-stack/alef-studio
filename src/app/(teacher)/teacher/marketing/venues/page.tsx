import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { marketingOwner } from "@/server/services/marketing"
import { dailyQueue, nextAllowedAt, venueLink, venueState } from "@/lib/marketing-venues"
import { VenuesBoard } from "@/components/marketing/VenuesBoard"

const VENUES_ON = false

export default async function MarketingVenuesPage() {
  if (!(await marketingOwner())) return null
  // Turned off at the owner's request (6 Dec 2026). The data is kept; delete this line to turn it back on.
  if (!VENUES_ON) redirect("/teacher/marketing")
  const now = new Date()
  const list = await db.promoVenue.findMany({ orderBy: [{ priority: "asc" }, { name: "asc" }] })
  // Requests from each venue: the ad link carries the venue's tag, and the request form keeps it
  const keys = list.map((v) => v.utmKey).filter((k): k is string => !!k)
  const leads = keys.length
    ? await db.inquiry.groupBy({ by: ["source"], where: { source: { in: keys } }, _count: true })
    : []
  const leadsBy = new Map(leads.map((l) => [l.source, l._count]))
  const queue = dailyQueue(list, now)

  return (
    <VenuesBoard
      queue={{ post: queue.post.map((v) => v.id), check: queue.check.map((v) => v.id) }}
      venues={list.map((v) => {
        const next = nextAllowedAt(v, now)
        return {
          id: v.id,
          name: v.name,
          url: v.url,
          postUrl: v.postUrl,
          category: v.category,
          audience: v.audience,
          language: v.language,
          geo: v.geo,
          cost: v.cost,
          rules: v.rules,
          rulesSource: v.rulesSource,
          rulesStatus: v.rulesStatus,
          rulesCheckedAt: v.rulesCheckedAt?.toISOString() ?? null,
          minDaysApart: v.minDaysApart,
          allowedWeekdays: v.allowedWeekdays,
          oneTime: v.oneTime,
          linksAllowed: v.linksAllowed,
          adsAllowed: v.adsAllowed,
          needsApproval: v.needsApproval,
          lastPostedAt: v.lastPostedAt?.toISOString() ?? null,
          nextAt: next?.toISOString() ?? null,
          postponedUntil: v.postponedUntil && v.postponedUntil > now ? v.postponedUntil.toISOString() : null,
          state: venueState(v, now),
          leads: (v.utmKey ? leadsBy.get(v.utmKey) ?? 0 : 0) + v.leads,
          priority: v.priority,
          adText: v.adText,
          note: v.note,
          active: v.active,
          excludedReason: v.excludedReason,
          link: venueLink(v.utmKey),
          linkStatus: v.linkStatus,
          discoveredFrom: v.discoveredFrom,
        }
      })}
    />
  )
}
