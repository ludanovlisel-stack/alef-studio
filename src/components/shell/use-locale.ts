"use client"

import { usePref } from "./prefs"

export type Locale = "ru" | "he"

// UI language for navigation chrome; learning content keeps its own direction
export function useLocale() {
  return usePref<Locale>("lang", "ru")
}
