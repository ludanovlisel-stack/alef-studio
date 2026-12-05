import { db } from "@/server/db"
import { marketingOwner } from "@/server/services/marketing"
import { ProspectsBoard } from "@/components/marketing/ProspectsBoard"

export default async function MarketingProspectsPage() {
  if (!(await marketingOwner())) return null
  const list = await db.prospect.findMany({ orderBy: [{ createdAt: "desc" }], take: 300 })
  return (
    <ProspectsBoard
      prospects={list.map((p) => ({
        id: p.id, url: p.url, source: p.source, postedAt: p.postedAt?.toISOString() ?? null, summary: p.summary,
        audience: p.audience, fit: p.fit, status: p.status, replyDraft: p.replyDraft, note: p.note, createdAt: p.createdAt.toISOString(),
      }))}
    />
  )
}
