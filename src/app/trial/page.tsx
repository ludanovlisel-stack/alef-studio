import type { Metadata } from "next"
import Home from "../page"

// The room for signing up: the free trial lesson form: the home page with the camera inside that room
export const metadata: Metadata = {
  title: { absolute: "Бесплатное пробное занятие по ивриту — LexIvrit" },
  description: "Запишитесь на бесплатное пробное занятие: 45 минут онлайн, знакомство, диагностика уровня и план занятий.",
  alternates: { canonical: "/trial" },
}

export default function TrialPage(props: Parameters<typeof Home>[0]) {
  return <Home {...props} />
}
