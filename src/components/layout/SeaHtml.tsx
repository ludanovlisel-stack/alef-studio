"use client"

import { useEffect } from "react"

/** Puts the sea of the cabinets on <html> too, so dialogs and menus opened in a portal take the same glass */
export function SeaHtml() {
  useEffect(() => {
    document.documentElement.classList.add("lx-cab-sea")
    return () => document.documentElement.classList.remove("lx-cab-sea")
  }, [])
  return null
}
