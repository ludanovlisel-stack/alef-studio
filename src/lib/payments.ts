// Card payment through Morning (the clearing itself is done by Grow). The site only sends the student
// to Morning's payment page; it never sees card details and does not learn whether the payment went through.
// A plan with an empty `link` has no «Оплатить картой» button and no payment page.

export type PayPlanKey = "single" | "pack10" | "pack20"

export interface PayPlan {
  key: PayPlanKey
  title: string
  price: number
  /** Shown under the price on the payment page */
  note: string
  /** The payment link made in Morning: תשלומים → לינקים לתשלום */
  link: string
}

export const PAY_PLANS: Record<PayPlanKey, PayPlan> = {
  single: { key: "single", title: "Разовое занятие", price: 70, note: "Урок 60 минут онлайн", link: "https://mrng.to/HITW8yfVqr" },
  pack10: { key: "pack10", title: "Пакет из 10 занятий", price: 630, note: "Действует 3 месяца со дня оплаты", link: "https://mrng.to/CSCfCNNbB7" },
  pack20: { key: "pack20", title: "Пакет из 20 занятий", price: 1190, note: "Действует 6 месяцев со дня оплаты", link: "https://mrng.to/4XekANAeRT" },
}

export function payPlan(key: string): PayPlan | null {
  const plan = (PAY_PLANS as Record<string, PayPlan | undefined>)[key]
  return plan && /^https:\/\//.test(plan.link) ? plan : null
}

/** Whether any card payment is set up: the FAQ and the price cards follow it */
export const CARD_PAYMENT_ON = Object.values(PAY_PLANS).some((p) => /^https:\/\//.test(p.link))

/** The buyer's country on the payment form (Grow asks for it before payment) */
export const PAY_COUNTRIES = ["Израиль", "Россия", "Украина", "Беларусь", "Казахстан", "Другая страна"] as const

/** Hebrew level the student picks on the form, as the level of the new cabinet */
export const PAY_LEVELS = [
  { value: "", label: "Не знаю / определим на занятии", level: "ZERO" },
  { value: "zero", label: "С нуля — не знаю ни одной буквы", level: "ZERO" },
  { value: "alef", label: "Знаю алфавит, немного читаю", level: "ALEF" },
  { value: "bet", label: "Понимаю простые тексты", level: "BET" },
  { value: "gimel", label: "Могу общаться на бытовые темы", level: "GIMEL" },
  { value: "dalet", label: "Свободно говорю, хочу продвинутый уровень", level: "DALET" },
] as const
