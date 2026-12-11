// The Little Ember test stands open only on the test copy (Vercel sets DATABASE_SCHEMA=staging for it) and on the
// local dev server, never on the live site. Kept here so the stands do not depend on other unfinished work.
export function emberStandOpen(): boolean {
  const schema = process.env.DATABASE_SCHEMA?.trim()
  return schema === "staging" || process.env.NODE_ENV === "development"
}
