import { describe, expect, it } from "vitest"
import { inquiryMessage, TRANSLATION_MESSAGE } from "@/server/services/notify"

describe("уведомление преподавателю о заявке", () => {
  const base = { name: "Анна", email: null, phone: "+972500000000", contactMethod: "whatsapp", goals: "Диплом" }

  it("заказ перевода называется «Заявка на перевод», без строки-метки", () => {
    const text = inquiryMessage({ ...base, message: TRANSLATION_MESSAGE })
    expect(text).toContain("Заявка на перевод")
    expect(text).toContain("Что перевести: Диплом")
    expect(text).not.toContain(TRANSLATION_MESSAGE)
  })

  it("заявка на урок осталась прежней", () => {
    const text = inquiryMessage({ ...base, message: "Уровень: alef" })
    expect(text).toContain("Заявка на пробный урок")
    expect(text).toContain("Цели: Диплом")
  })
})
