/**
 * Little Ember across the platform: one fox, one model file, and a profile for each kind of place she appears in.
 * A profile sets her size, composition, light, how lively she is, which site events she answers and how, and
 * where the 2D fox stays instead. The home page profile is the approved one (ember/polish-1) and is not tuned here.
 *
 * The teacher can change a section's profile and a few of its settings without code («Управление Little Ember»):
 * see src/lib/ember-settings.ts for what is stored and how it is applied.
 */
import { EMBER_HOME_BEHAVIOUR, emberSettings, type EmberBehaviour, type EmberLight, type EmberSettings, type EmberVariant } from "./config"

export type EmberProfileId =
  | "homepage" | "welcome" | "adult-dashboard" | "child-dashboard" | "lesson" | "celebration" | "compact" | "teacher-preview"

/**
 * Site events (the existing «lx-fox» channel, `foxReact(...)`). The 2D fox answers them too.
 * greet — a student comes in (the cabinet, the start of a lesson); success — a right answer; hint — a wrong answer
 * or a hint (support, never disappointment); complete — a lesson finished; achievement — a reward or a new stage;
 * pet — a tap on her; idle — a long pause in the student's work.
 */
export type EmberEvent = "greet" | "success" | "hint" | "complete" | "achievement" | "pet" | "idle"

export const EMBER_EVENTS: { id: EmberEvent; label: string }[] = [
  { id: "greet", label: "Вход в кабинет, начало урока" },
  { id: "success", label: "Правильный ответ" },
  { id: "hint", label: "Неправильный ответ, подсказка" },
  { id: "complete", label: "Урок или задание завершены" },
  { id: "achievement", label: "Награда, новый этап" },
  { id: "pet", label: "Нажатие на лисичку" },
  { id: "idle", label: "Долгая пауза в работе" },
]

/**
 * What she can do in answer, all made of approved movement only:
 * tilt — the approved curious head tilt (LE_surprise_v2); ears — a small flick of her ear; glow — the warm light
 * around her brightens for a moment. (The approved «happy», «jump», «walk» and «run» start from standing and have no
 * sit-up clip yet, so on the books they are not used: see docs/little-ember-platform.md.)
 */
export type EmberReaction = "tilt" | "ears" | "glow"

export const EMBER_REACTIONS: { id: EmberReaction; label: string }[] = [
  { id: "tilt", label: "Любопытный наклон головы" },
  { id: "ears", label: "Движение ушком" },
  { id: "glow", label: "Тёплое свечение" },
]

export type EmberIntensity = "calm" | "normal" | "lively"

export const EMBER_INTENSITY: Record<EmberIntensity, { label: string; idleCurious: [number, number] | null; lookScale: number }> = {
  calm: { label: "Спокойно", idleCurious: null, lookScale: 0.6 },
  normal: { label: "Обычно", idleCurious: [45, 90], lookScale: 0.85 },
  lively: { label: "Живо", idleCurious: [16, 32], lookScale: 1.1 },
}

export interface EmberProfile {
  label: string
  /** What she is there for (shown to the teacher) */
  purpose: string
  variant: EmberVariant
  light: EmberLight
  /** Box width, px, on wide screens and on phones; 0 on phones = the 2D fox there (or none, as the page had) */
  width: { wide: number; phone: number }
  /** Box width / height */
  aspect: number
  intensity: EmberIntensity
  greet: boolean
  /** The pointer is followed only this close to her, in canvas sizes (Infinity = anywhere on the page) */
  lookRange: number
  /** Frame rate cap: 0 = the screen's rate; 30 keeps every pose of her 30 fps clips at half the work */
  maxFps: number
  reactions: Record<EmberEvent, EmberReaction[]>
  /** Sharpness caps (device pixel ratio) */
  dpr: { desktop: number; phone: number }
  /** A warm 2D lantern beside her, as on the home page and the dashboard */
  lantern: boolean
}

const NONE: Record<EmberEvent, EmberReaction[]> = { greet: [], success: [], hint: [], complete: [], achievement: [], pet: [], idle: [] }

export const EMBER_PROFILES: Record<EmberProfileId, EmberProfile> = {
  homepage: {
    label: "Главная страница",
    purpose: "Хранительница книг у портала: художественный эталон (ember/polish-1)",
    variant: "a", light: "cinema", width: { wide: 640, phone: 320 }, aspect: 1.12,
    intensity: "normal", greet: false, lookRange: Infinity, maxFps: 0,
    reactions: { ...NONE, pet: ["tilt"] },
    dpr: { desktop: 1.5, phone: 1.25 }, lantern: true,
  },
  welcome: {
    label: "Экран входа",
    purpose: "Встречает у входа в кабинет, ненавязчиво в углу",
    variant: "a", light: "cinema", width: { wide: 440, phone: 0 }, aspect: 1.05,
    intensity: "calm", greet: true, lookRange: 2.5, maxFps: 30,
    reactions: { ...NONE, greet: ["tilt"], pet: ["tilt"] },
    dpr: { desktop: 1.25, phone: 1 }, lantern: false,
  },
  "adult-dashboard": {
    label: "Кабинет взрослого ученика",
    purpose: "Спокойная помощница рядом с уроками: приветствует, иногда наклоняет голову, радуется результатам",
    variant: "a", light: "cinema", width: { wide: 260, phone: 0 }, aspect: 1.05,
    intensity: "normal", greet: true, lookRange: 2, maxFps: 30,
    reactions: { greet: ["tilt"], success: ["ears", "glow"], hint: ["ears"], complete: ["tilt", "glow"], achievement: ["tilt", "glow"], pet: ["tilt"], idle: [] },
    dpr: { desktop: 1.25, phone: 1 }, lantern: true,
  },
  "child-dashboard": {
    label: "Детский кабинет",
    purpose: "Маленький спутник ребёнка: живее, чаще смотрит по сторонам, радуется каждому успеху",
    variant: "a", light: "cinema", width: { wide: 300, phone: 220 }, aspect: 1.05,
    intensity: "lively", greet: true, lookRange: 3, maxFps: 30,
    reactions: { greet: ["tilt", "glow"], success: ["tilt", "ears", "glow"], hint: ["ears"], complete: ["tilt", "glow"], achievement: ["tilt", "ears", "glow"], pet: ["tilt", "ears"], idle: ["tilt"] },
    dpr: { desktop: 1.25, phone: 1 }, lantern: false,
  },
  lesson: {
    label: "Урок",
    purpose: "Рядом с планом урока, не над материалом: почти неподвижна, отвечает на ответы и на конец урока",
    variant: "a", light: "cinema", width: { wide: 190, phone: 0 }, aspect: 0.95,
    intensity: "calm", greet: true, lookRange: 1.2, maxFps: 30,
    reactions: { greet: ["tilt"], success: ["ears", "glow"], hint: ["ears"], complete: ["tilt", "glow"], achievement: ["tilt", "glow"], pet: ["tilt"], idle: [] },
    dpr: { desktop: 1.25, phone: 1 }, lantern: false,
  },
  celebration: {
    label: "Праздник: урок завершён",
    purpose: "Радуется вместе с учеником на экране итога",
    variant: "a", light: "cinema", width: { wide: 280, phone: 190 }, aspect: 0.95,
    intensity: "lively", greet: true, lookRange: 2, maxFps: 30,
    reactions: { greet: ["tilt", "glow"], success: ["tilt", "glow"], hint: ["ears"], complete: ["tilt", "ears", "glow"], achievement: ["tilt", "ears", "glow"], pet: ["tilt", "ears"], idle: [] },
    dpr: { desktop: 1.25, phone: 1 }, lantern: false,
  },
  compact: {
    label: "Маленькое место",
    purpose: "Небольшая лисичка в узком месте: тише и легче для устройства",
    variant: "a", light: "cinema", width: { wide: 160, phone: 140 }, aspect: 1.0,
    intensity: "calm", greet: false, lookRange: 1.2, maxFps: 30,
    reactions: { ...NONE, success: ["glow"], complete: ["tilt", "glow"], pet: ["tilt"] },
    dpr: { desktop: 1.25, phone: 1 }, lantern: false,
  },
  "teacher-preview": {
    label: "Предпросмотр преподавателя",
    purpose: "Стенд «Управление Little Ember»: все реакции, без ограничения кадров",
    variant: "a", light: "cinema", width: { wide: 360, phone: 260 }, aspect: 1.05,
    intensity: "normal", greet: true, lookRange: 2, maxFps: 0,
    reactions: { greet: ["tilt"], success: ["ears", "glow"], hint: ["ears"], complete: ["tilt", "glow"], achievement: ["tilt", "glow"], pet: ["tilt"], idle: [] },
    dpr: { desktop: 1.5, phone: 1.25 }, lantern: true,
  },
}

/** A stage's own settings for a profile (the home page keeps exactly the approved ones) */
export function profileSettings(id: EmberProfileId, o: {
  intensity?: EmberIntensity
  /** The stack of books under her (default: with books) */
  books?: boolean
  /** Camera angle: one of the approved compositions */
  angle?: EmberVariant
  /** Where she looks when nobody points near her: degrees, + = toward the right of the screen */
  restYaw?: number
} = {}): EmberSettings {
  const p = EMBER_PROFILES[id]
  if (id === "homepage") return emberSettings({ variant: p.variant, light: p.light, behaviour: EMBER_HOME_BEHAVIOUR })
  const I = EMBER_INTENSITY[o.intensity ?? p.intensity]
  const behaviour: Partial<EmberBehaviour> = { greet: p.greet, idleCurious: I.idleCurious, lookScale: I.lookScale, lookRange: p.lookRange, maxFps: p.maxFps }
  const s = emberSettings({ variant: o.angle ?? p.variant, light: p.light, behaviour })
  s.books.show = o.books ?? true
  if (o.restYaw !== undefined) s.look.restYaw = o.restYaw
  s.stage.dprDesktop = p.dpr.desktop
  s.stage.dprPhone = p.dpr.phone
  return s
}
