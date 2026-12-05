/** How a visitor asks to be reached about a trial lesson: one way is enough */
export const CONTACT_METHODS = [
  { key: "whatsapp", label: "WhatsApp", field: "Номер WhatsApp", placeholder: "+972 50 000 0000", inputMode: "tel", autoComplete: "tel" },
  { key: "telegram", label: "Telegram", field: "Ник или номер в Telegram", placeholder: "@username", inputMode: "text", autoComplete: "off" },
  { key: "email", label: "Email", field: "Электронная почта", placeholder: "you@example.com", inputMode: "email", autoComplete: "email" },
  { key: "phone", label: "Телефон", field: "Номер телефона", placeholder: "+972 50 000 0000", inputMode: "tel", autoComplete: "tel" },
] as const

export type ContactMethod = (typeof CONTACT_METHODS)[number]["key"]

export function isContactMethod(v: unknown): v is ContactMethod {
  return CONTACT_METHODS.some((m) => m.key === v)
}

export function contactMethodLabel(v: string | null | undefined) {
  return CONTACT_METHODS.find((m) => m.key === v)?.label ?? null
}

/** The contact checked for its kind; null when it cannot be right. Returns the cleaned value. */
export function cleanContact(method: ContactMethod, raw: string): string | null {
  const v = raw.trim()
  if (!v || v.length > 120) return null
  if (method === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? v.toLowerCase() : null
  const digits = v.replace(/\D/g, "")
  if (method === "telegram") {
    if (/^@?[A-Za-z][A-Za-z0-9_]{3,31}$/.test(v)) return v.startsWith("@") ? v : `@${v}`
    return digits.length >= 7 && digits.length <= 15 ? v : null
  }
  return digits.length >= 7 && digits.length <= 15 ? v : null
}

/** A Telegram @name as a t.me link; null for a phone number */
export function telegramLink(v: string) {
  const m = /^@?([A-Za-z][A-Za-z0-9_]{3,31})$/.exec(v.trim())
  return m ? `https://t.me/${m[1]}` : null
}
