import type { Metadata } from "next"
import { pageMeta } from "@/lib/seo"
import Home from "../page"

// The reception of the island: the home page with the camera inside, at the prices and the trial-lesson form
export const metadata: Metadata = pageMeta({
  title: "Цены на уроки иврита онлайн, первое занятие бесплатно — LexIvrit",
  description: "Разовое занятие 70 ₪, пакеты из 10 и 20 занятий. Первое занятие по ивриту онлайн — бесплатно.",
  path: "/prices",
})

export default function PricesPage(props: Parameters<typeof Home>[0]) {
  return <Home {...props} />
}
