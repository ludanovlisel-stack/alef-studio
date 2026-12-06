import { PrismaClient } from "@prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"

// Queues a short note for the project's feedback chat «Алеф (проект)»: `npm run tg:send -- "текст"`.
// The site's scheduler (every 5 minutes) sends it with the bot; the bot token never leaves the server.

const OUTBOX_KEY = "telegram.projectChat.outbox"

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) })

async function main() {
  const text = process.argv.slice(2).join(" ").trim()
  if (!text) throw new Error("нет текста сообщения")
  const row = await db.siteSettings.findUnique({ where: { key: OUTBOX_KEY } })
  const old = (row?.value as { notes?: unknown } | null)?.notes
  const notes = (Array.isArray(old) ? old : []) as Array<{ id: string; text: string }>
  notes.push({ id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, text })
  await db.siteSettings.upsert({ where: { key: OUTBOX_KEY }, create: { key: OUTBOX_KEY, value: { notes } }, update: { value: { notes } } })
  console.log(`В очереди на отправку в чат: ${notes.length}. Уйдёт в течение 5 минут.`)
}

main().catch((e) => { console.error("ERR", e instanceof Error ? e.message : e); process.exitCode = 1 }).finally(() => db.$disconnect())
