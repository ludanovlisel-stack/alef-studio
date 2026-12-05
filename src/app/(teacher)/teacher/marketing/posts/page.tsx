import { db } from "@/server/db"
import { geminiConfigured, marketingOwner } from "@/server/services/marketing"
import { PostsBoard } from "@/components/marketing/PostsBoard"

export default async function MarketingPostsPage() {
  if (!(await marketingOwner())) return null
  const [posts, venues] = await Promise.all([
    db.marketingPost.findMany({ where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 300 }),
    db.promoVenue.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ])
  return (
    <PostsBoard
      aiReady={geminiConfigured()}
      venues={venues}
      posts={posts.map((p) => ({
        id: p.id,
        title: p.title,
        body: p.body,
        platform: p.platform,
        category: p.category,
        audience: p.audience,
        imageText: p.imageText,
        status: p.status,
        needsReview: p.needsReview,
        reviewNote: p.reviewNote,
        seriesId: p.seriesId,
        aiGenerated: p.aiGenerated,
        scheduledAt: p.scheduledAt?.toISOString() ?? null,
        publishedAt: p.publishedAt?.toISOString() ?? null,
        externalUrl: p.externalUrl,
        error: p.error,
        createdAt: p.createdAt.toISOString(),
      }))}
    />
  )
}
