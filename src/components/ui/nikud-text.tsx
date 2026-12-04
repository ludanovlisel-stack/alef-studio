import type { ReactNode } from "react"
import { NIKUD_CARRIER, withNikudCarrier } from "@/lib/nikud"

// Following Hebrew letters stay in the same RTL run ("ִי" → "אִי", not "יאִ")
const ORPHAN = /(?<![א-תיִ-ﭏ֑-ׇ])((?:◌)?[֑-ׇֽֿׁׂׅׄ]+[א-ת֑-ׇ]*)/

// Isolated so a Hebrew carrier inside Russian text doesn't flip neighbouring parentheses
export function nikud(text: string | null | undefined): ReactNode {
  if (!text) return text ?? null
  const parts = text.split(ORPHAN)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 ? (
      <span key={i} className="nikud-sign" dir="rtl">{withNikudCarrier(part.replace("◌", "")) || NIKUD_CARRIER}</span>
    ) : (
      part
    ),
  )
}
