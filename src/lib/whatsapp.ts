/**
 * A phone as typed in a student's card → the number for a wa.me link (country code, digits only).
 * «050-123-4567» is an Israeli number: 972501234567. Null when it does not look like a phone.
 */
export function waNumber(raw: string | null | undefined): string | null {
  const v = raw?.trim()
  if (!v) return null
  let digits = v.replace(/\D/g, "")
  if (!v.startsWith("+")) {
    if (digits.startsWith("00")) digits = digits.slice(2)
    else if (digits.startsWith("0")) digits = `972${digits.slice(1)}`
  }
  return digits.length >= 9 && digits.length <= 15 ? digits : null
}

/** A WhatsApp chat with the text already typed in: the teacher only presses «Отправить» */
export const waLink = (number: string, text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`
