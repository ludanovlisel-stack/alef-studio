import { config } from "dotenv"
// Load .env.local first (Next.js convention), then fall back to .env
config({ path: ".env.local" })
config()

import { defineConfig } from "prisma/config"
import { PrismaPg } from "@prisma/adapter-pg"

// Use DIRECT_URL for migrations (bypasses pgBouncer / transaction pooler).
// Fall back to DATABASE_URL in local development where DIRECT_URL is not set.
const migrationUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL!

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: migrationUrl,
  },
  migrate: {
    adapter: () => new PrismaPg({ connectionString: migrationUrl }),
  },
})
