import { ru } from "./ru";
import { he } from "./he";

export const translations = { ru, he } as const;
export type Locale = keyof typeof translations;
export type TranslationKey = keyof typeof ru;

export function t(locale: Locale, key: string): string {
  const keys = key.split(".");
  let obj: Record<string, unknown> = translations[locale] as Record<string, unknown>;
  for (const k of keys) {
    if (obj && typeof obj === "object" && k in obj) {
      obj = obj[k] as Record<string, unknown>;
    } else {
      const fallback = translations.ru as Record<string, unknown>;
      let fb: Record<string, unknown> = fallback;
      for (const fk of keys) {
        if (fb && typeof fb === "object" && fk in fb) {
          fb = fb[fk] as Record<string, unknown>;
        } else return key;
      }
      return String(fb);
    }
  }
  return String(obj);
}

export { ru, he };
