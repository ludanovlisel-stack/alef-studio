// The test copy of the site (staging) runs the same code against its own empty tables:
// Vercel sets DATABASE_SCHEMA=staging only for the «staging» branch, never for the real site.
// Server-only: these read the server's environment.

/** The database schema with the site's tables; the real site uses the default one */
export function dbSchema(): string | undefined {
  const s = process.env.DATABASE_SCHEMA?.trim()
  return s && /^[a-z_][a-z0-9_]*$/.test(s) ? s : undefined
}

/** True on the test copy: a banner, no search engines, a pretend payment page, reset links on screen */
export function isStaging(): boolean {
  return dbSchema() === "staging"
}
