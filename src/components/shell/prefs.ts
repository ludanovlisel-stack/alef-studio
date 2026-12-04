"use client"

import { useCallback, useSyncExternalStore } from "react"

const EVENT = "ds-pref-change"
const memory = new Map<string, string>()

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb)
  window.addEventListener(EVENT, cb)
  return () => {
    window.removeEventListener("storage", cb)
    window.removeEventListener(EVENT, cb)
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null
  } catch {
    return memory.get(key) ?? null
  }
}

// Per-viewer UI preference; falls back to memory when storage is blocked
export function usePref<T extends string>(key: string, fallback: T): [T, (v: T) => void] {
  const value = useSyncExternalStore(subscribe, () => (read(key) as T | null) ?? fallback, () => fallback)
  const set = useCallback((v: T) => {
    memory.set(key, v)
    try { localStorage.setItem(key, v) } catch { /* storage unavailable */ }
    window.dispatchEvent(new Event(EVENT))
  }, [key])
  return [value, set]
}

export function useMediaQuery(query: string, serverDefault: boolean) {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query)
      mq.addEventListener("change", cb)
      return () => mq.removeEventListener("change", cb)
    },
    () => window.matchMedia(query).matches,
    () => serverDefault,
  )
}
