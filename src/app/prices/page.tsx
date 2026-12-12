import type { Metadata } from "next"
import Home from "../page"

// The reception of the island: the home page with the camera inside, at the prices and the trial-lesson form
export const metadata: Metadata = {
  title: { absolute: "Стоимость занятий и запись на пробное — LexIvrit" },
  description: "Разовое занятие, пакеты из 10 и 20 занятий и запись на бесплатное пробное занятие по ивриту онлайн.",
  alternates: { canonical: "/prices" },
}

export default function PricesPage(props: Parameters<typeof Home>[0]) {
  return <Home {...props} />
}
