import type { Metadata } from "next"
import { pageMeta } from "@/lib/seo"
import Home from "../page"

// The café of the island: the home page with the camera at the café table (a one-minute sample lesson)
export const metadata: Metadata = pageMeta({
  title: "Бесплатный мини-урок иврита онлайн: закажите кофе — LexIvrit",
  description: "Закажите кофе на иврите: короткий интерактивный урок без регистрации — фраза, слово, перевод и заказ.",
  path: "/try",
})

export default function TryPage(props: Parameters<typeof Home>[0]) {
  return <Home {...props} />
}
