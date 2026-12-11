import { db } from "@/server/db"
import { EMBER_SETTINGS_KEY, resolveAllEmberSections, type EmberSectionId, type EmberSection } from "@/lib/ember-settings"

/** The teacher's choices for Little Ember in every section (the defaults where nothing is stored or the database is unreachable) */
export async function getEmberSections(): Promise<Record<EmberSectionId, EmberSection>> {
  try {
    const row = await db.siteSettings.findUnique({ where: { key: EMBER_SETTINGS_KEY } })
    return resolveAllEmberSections(row?.value)
  } catch {
    return resolveAllEmberSections(null)
  }
}
