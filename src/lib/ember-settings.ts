import { z } from "zod"
import { EMBER_PROFILES, type EmberEvent, type EmberIntensity, type EmberProfileId, type EmberReaction } from "@/components/ember/profiles"

/**
 * «Управление Little Ember»: what the teacher can set for each place the fox appears in, without code.
 * Stored as one row of SiteSettings (key `ember.settings`); anything missing falls back to the defaults below,
 * so a page works the same with no row at all. Only looks and behaviour: nothing here touches lessons or results.
 */

export const EMBER_SETTINGS_KEY = "ember.settings"

export type EmberSectionId = "homepage" | "welcome" | "adult-dashboard" | "lesson"

export const EMBER_SECTIONS: { id: EmberSectionId; label: string; where: string; modes: EmberMode[] }[] = [
  { id: "homepage", label: "Главная страница", where: "Первый экран сайта, у портала (утверждённая композиция)", modes: ["3d", "2d"] },
  { id: "welcome", label: "Экран входа", where: "Страница «Вход», правый нижний угол (на компьютере)", modes: ["3d", "2d", "off"] },
  { id: "adult-dashboard", label: "Кабинет ученика", where: "Главная страница кабинета, под карточками, рядом с фонарём", modes: ["3d", "2d", "off"] },
  { id: "lesson", label: "Урок", where: "Под планом урока, слева от материала (на широком экране)", modes: ["3d", "2d", "off"] },
]

export type EmberMode = "3d" | "2d" | "off"
export const EMBER_MODE_LABEL: Record<EmberMode, string> = { "3d": "Объёмная (3D)", "2d": "Рисованная (2D)", off: "Не показывать" }

export interface EmberSection {
  mode: EmberMode
  profile: EmberProfileId
  intensity: EmberIntensity
  /** Size against the profile's, % */
  scale: number
  /** Where in her place she stands */
  align: "start" | "center" | "end"
  /** Her answers to site events; null = the profile's own */
  reactions: Record<EmberEvent, EmberReaction[]> | null
}

export const EMBER_SECTION_DEFAULTS: Record<EmberSectionId, EmberSection> = {
  homepage: { mode: "3d", profile: "homepage", intensity: "normal", scale: 100, align: "end", reactions: null },
  welcome: { mode: "3d", profile: "welcome", intensity: "calm", scale: 100, align: "end", reactions: null },
  "adult-dashboard": { mode: "3d", profile: "adult-dashboard", intensity: "normal", scale: 100, align: "end", reactions: null },
  lesson: { mode: "3d", profile: "lesson", intensity: "calm", scale: 100, align: "center", reactions: null },
}

const reactionList = z.array(z.enum(["tilt", "ears", "glow"])).max(3)
const sectionSchema = z.object({
  mode: z.enum(["3d", "2d", "off"]),
  profile: z.enum(Object.keys(EMBER_PROFILES) as [EmberProfileId, ...EmberProfileId[]]),
  intensity: z.enum(["calm", "normal", "lively"]),
  scale: z.number().int().min(70).max(130),
  align: z.enum(["start", "center", "end"]),
  reactions: z.object({
    greet: reactionList, success: reactionList, hint: reactionList, complete: reactionList,
    achievement: reactionList, pet: reactionList, idle: reactionList,
  }).nullable(),
})

export const emberSettingsSchema = z.object({
  sections: z.object({
    homepage: sectionSchema.optional(),
    welcome: sectionSchema.optional(),
    "adult-dashboard": sectionSchema.optional(),
    lesson: sectionSchema.optional(),
  }),
})

export type EmberStored = z.infer<typeof emberSettingsSchema>

/** What a page uses for a section: the stored choice where it is valid, the default otherwise */
export function resolveEmberSection(id: EmberSectionId, stored: unknown): EmberSection {
  const parsed = emberSettingsSchema.safeParse(stored)
  const s = parsed.success ? parsed.data.sections[id] : undefined
  const d = EMBER_SECTION_DEFAULTS[id]
  if (!s) return d
  const section = { ...d, ...s }
  // The home page keeps its approved composition: only 3D / 2D can be chosen there
  if (id === "homepage") return { ...d, mode: s.mode === "2d" ? "2d" : "3d" }
  if (!EMBER_SECTIONS.find((x) => x.id === id)!.modes.includes(section.mode)) section.mode = d.mode
  return section
}

export function resolveAllEmberSections(stored: unknown): Record<EmberSectionId, EmberSection> {
  return Object.fromEntries(EMBER_SECTIONS.map((s) => [s.id, resolveEmberSection(s.id, stored)])) as Record<EmberSectionId, EmberSection>
}
