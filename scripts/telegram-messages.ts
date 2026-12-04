import { PrismaClient } from "@prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"

// Prints Telegram feedback-chat messages: `npm run tg:read -- [minutes]` (default 180, 0 = all)

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) })
const minutes = Number(process.argv[2] ?? 180)

async function main() {
  const messages = await db.telegramMessage.findMany({
    where: minutes > 0 ? { sentAt: { gte: new Date(Date.now() - minutes * 60_000) } } : {},
    orderBy: { sentAt: "asc" },
  })
  if (!messages.length) {
    console.log(`Нет сообщений за последние ${minutes > 0 ? `${minutes} мин.` : "всё время"}`)
    return
  }
  for (const m of messages) {
    const time = m.sentAt.toLocaleString("ru-RU", { timeZone: "Asia/Jerusalem" })
    const who = m.fromName ?? m.fromUsername ?? "?"
    console.log(`--- ${time} | ${who}${m.isEdited ? " (изменено)" : ""} | чат: ${m.chatTitle ?? m.chatId}`)
    if (m.text) console.log(m.text)
    if (m.photoUrl) console.log(`[фото] ${m.photoUrl}`)
  }
}

main().catch((e) => console.error("ERR", e instanceof Error ? e.message : e)).finally(() => db.$disconnect())
