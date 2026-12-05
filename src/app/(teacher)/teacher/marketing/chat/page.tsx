import { db } from "@/server/db"
import { geminiConfigured, marketingOwner } from "@/server/services/marketing"
import { MarketingChat } from "@/components/marketing/MarketingChat"

export default async function MarketingChatPage() {
  if (!(await marketingOwner())) return null
  const messages = (await db.marketingMessage.findMany({ orderBy: { createdAt: "desc" }, take: 60 })).reverse()
  return <MarketingChat aiReady={geminiConfigured()} initial={messages.map((m) => ({ id: m.id, role: m.role, content: m.content }))} />
}
