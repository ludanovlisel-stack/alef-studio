import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: Date | string, locale: string = "ru-RU"): string {
  return new Date(date).toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatTime(date: Date | string, locale: string = "ru-RU"): string {
  return new Date(date).toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jerusalem",
  });
}

export function formatDateTime(date: Date | string, locale: string = "ru-RU"): string {
  return `${formatDate(date, locale)}, ${formatTime(date, locale)}`;
}

export function getLevelLabel(level: string, locale: string = "ru"): string {
  const labels: Record<string, Record<string, string>> = {
    ru: {
      ZERO: "Полный ноль",
      ALEF: "Алеф",
      ALEF_PLUS: "Алеф+",
      BET: "Бет",
      GIMEL: "Гимель",
      DALET: "Далет",
      HE: "Хей",
      YAEL: "YAEL/YAELNET",
    },
    he: {
      ZERO: "אפס מוחלט",
      ALEF: "אלף",
      ALEF_PLUS: "אלף+",
      BET: "בית",
      GIMEL: "גימל",
      DALET: "דלת",
      HE: "הא",
      YAEL: "יע\"ל",
    },
  };
  return labels[locale]?.[level] ?? level;
}

export const HEBREW_LEVELS = ["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE", "YAEL"] as const;

export function minutesToHoursMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} мин`;
  if (m === 0) return `${h} ч`;
  return `${h} ч ${m} мин`;
}

export function truncate(str: string, length: number): string {
  if (str.length <= length) return str;
  return str.slice(0, length) + "...";
}

export function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[а-яёА-ЯЁ]/g, (char) => {
      const map: Record<string, string> = {
        а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo",
        ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m",
        н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u",
        ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch",
        ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
      };
      return map[char] || char;
    })
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}
