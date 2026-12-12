import type { Metadata } from "next"
import Home from "../page"

// The café of the island: the home page with the camera at the café table (a one-minute sample lesson)
export const metadata: Metadata = {
  title: { absolute: "Пробный урок иврита в кафе — LexIvrit" },
  description: "Закажите кофе на иврите: короткий интерактивный урок без регистрации — фраза, слово, перевод и заказ.",
  alternates: { canonical: "/try" },
}

export default function TryPage(props: Parameters<typeof Home>[0]) {
  return <Home {...props} />
}
