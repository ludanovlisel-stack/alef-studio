import { z } from "zod"
import { EMBER_PROFILES, type EmberEvent, type EmberIntensity, type EmberProfileId, type EmberReaction } from "@/components/ember/profiles"

/**
 * «Управление Little Ember»: what the teacher can set for each place the fox appears in, without code.
 * Stored on the server as one row of SiteSettings (key `ember.settings`), so it holds after a reload, on any device
 * and for every student; anything missing falls back to the defaults below, so a page works the same with no row at
 * all. Only looks and behaviour: nothing here touches lessons, results or marks.
 */

export const EMBER_SETTINGS_KEY = "ember.settings"

export type EmberSectionId = "homepage" | "welcome" | "adult-dashboard" | "lesson" | "lesson-complete"
export type EmberAudience = "adult" | "child"

export type EmberMode = "3d" | "2d" | "off"
/** On phones: a still picture of the same 3D fox (light), the drawn fox, or nothing */
export type EmberPhoneMode = "still" | "2d" | "off"
export type EmberGaze = "student" | "left" | "right"
export type EmberAngle = "a" | "b" | "c"

export const EMBER_SECTIONS: {
  id: EmberSectionId; label: string; where: string; modes: EmberMode[]
  /** Shown on phones at all (elsewhere the page keeps the phone screen for the lesson itself) */
  phone: boolean
  /** Has the supportive phrases */
  phrases?: boolean
}[] = [
  { id: "homepage", label: "Главная страница", where: "Первый экран сайта, у портала (утверждённая композиция)", modes: ["3d", "2d"], phone: true },
  { id: "welcome", label: "Экран входа", where: "Страница «Вход», справа от формы, у портала (на компьютере и планшете)", modes: ["3d", "2d", "off"], phone: false },
  { id: "adult-dashboard", label: "Кабинет ученика", where: "Главная страница кабинета, под карточками, рядом с фонарём (на компьютере)", modes: ["3d", "2d", "off"], phone: false },
  { id: "lesson", label: "Урок", where: "Под планом урока, слева от материала (на широком экране)", modes: ["3d", "2d", "off"], phone: false },
  { id: "lesson-complete", label: "Завершение урока", where: "Экран «Урок завершён»: лисичка и поддерживающая фраза", modes: ["3d", "2d", "off"], phone: true, phrases: true },
]

export const EMBER_MODE_LABEL: Record<EmberMode, string> = { "3d": "Объёмная (3D)", "2d": "Рисованная (2D)", off: "Не показывать" }
export const EMBER_PHONE_MODE_LABEL: Record<EmberPhoneMode, string> = { still: "Снимок объёмной лисички", "2d": "Рисованная", off: "Не показывать" }
export const EMBER_GAZE: Record<EmberGaze, { label: string; yaw: number }> = {
  student: { label: "На ученика", yaw: 14 },
  left: { label: "Влево", yaw: -14 },
  right: { label: "Вправо", yaw: 30 },
}
export const EMBER_ANGLE_LABEL: Record<EmberAngle, string> = { a: "Уютные три четверти", b: "На уровне глаз", c: "Чуть сверху" }

/** How she behaves for one kind of student */
export interface EmberBehaviourChoice {
  intensity: EmberIntensity
  /** Her answers to site events; null = the profile's own */
  reactions: Record<EmberEvent, EmberReaction[]> | null
}

export interface EmberSection {
  mode: EmberMode
  phoneMode: EmberPhoneMode
  profile: EmberProfileId
  /** The stack of books under her (without: she sits on the page with a soft shade) */
  books: boolean
  /** Size against the profile's, %, on computers and on phones */
  scale: number
  phoneScale: number
  /** Where in her place she stands, across and up/down (px, + = higher) */
  align: "start" | "center" | "end"
  lift: number
  gaze: EmberGaze
  angle: EmberAngle
  /** Her warm light, % */
  glow: number
  /** Supportive phrases in Hebrew with the translation (the end of a lesson) */
  phrases: boolean
  adult: EmberBehaviourChoice
  child: EmberBehaviourChoice
}

const base = (profile: EmberProfileId, patch: Partial<EmberSection> = {}): EmberSection => ({
  mode: "3d", phoneMode: "still", profile, books: true, scale: 100, phoneScale: 100, align: "end", lift: 0,
  gaze: "student", angle: "a", glow: 100, phrases: false,
  adult: { intensity: EMBER_PROFILES[profile].intensity, reactions: null },
  child: { intensity: "lively", reactions: null },
  ...patch,
})

/** The approved settings (also what «Всё по умолчанию» brings back) */
export const EMBER_SECTION_DEFAULTS: Record<EmberSectionId, EmberSection> = {
  homepage: base("homepage"),
  welcome: base("welcome"),
  "adult-dashboard": base("adult-dashboard"),
  // Inside a lesson she is a small helper beside the material: no pedestal of books, a soft shade under her paws
  lesson: base("lesson", { books: false, align: "center" }),
  "lesson-complete": base("celebration", { books: false, align: "center", phrases: true }),
}

const reactionList = z.array(z.enum(["tilt", "ears", "glow"])).max(3)
const reactions = z.object({
  greet: reactionList, success: reactionList, hint: reactionList, complete: reactionList,
  achievement: reactionList, pet: reactionList, idle: reactionList,
}).nullable()
const behaviour = z.object({ intensity: z.enum(["calm", "normal", "lively"]), reactions })
const sectionSchema = z.object({
  mode: z.enum(["3d", "2d", "off"]),
  phoneMode: z.enum(["still", "2d", "off"]),
  profile: z.enum(Object.keys(EMBER_PROFILES) as [EmberProfileId, ...EmberProfileId[]]),
  books: z.boolean(),
  scale: z.number().int().min(60).max(150),
  phoneScale: z.number().int().min(60).max(150),
  align: z.enum(["start", "center", "end"]),
  lift: z.number().int().min(-60).max(60),
  gaze: z.enum(["student", "left", "right"]),
  angle: z.enum(["a", "b", "c"]),
  glow: z.number().int().min(0).max(100),
  phrases: z.boolean(),
  adult: behaviour,
  child: behaviour,
}).partial()

export const emberSettingsSchema = z.object({
  sections: z.object({
    homepage: sectionSchema.optional(),
    welcome: sectionSchema.optional(),
    "adult-dashboard": sectionSchema.optional(),
    lesson: sectionSchema.optional(),
    "lesson-complete": sectionSchema.optional(),
  }),
})

export type EmberStored = z.infer<typeof emberSettingsSchema>

/** What a page uses for a section: the stored choice where it is valid, the default otherwise */
export function resolveEmberSection(id: EmberSectionId, stored: unknown): EmberSection {
  const parsed = emberSettingsSchema.safeParse(stored)
  const s = parsed.success ? parsed.data.sections[id] : undefined
  const d = EMBER_SECTION_DEFAULTS[id]
  if (!s) return d
  const section: EmberSection = { ...d, ...s, adult: { ...d.adult, ...s.adult }, child: { ...d.child, ...s.child } }
  // The home page keeps its approved composition: only 3D / 2D can be chosen there
  if (id === "homepage") return { ...d, mode: s.mode === "2d" ? "2d" : "3d" }
  if (!EMBER_SECTIONS.find((x) => x.id === id)!.modes.includes(section.mode)) section.mode = d.mode
  return section
}

export function resolveAllEmberSections(stored: unknown): Record<EmberSectionId, EmberSection> {
  return Object.fromEntries(EMBER_SECTIONS.map((s) => [s.id, resolveEmberSection(s.id, stored)])) as Record<EmberSectionId, EmberSection>
}
