import type { Metadata } from "next"
import { pageMeta } from "@/lib/seo"
import Home from "../page"

// The room for signing up: the free trial lesson form: the home page with the camera inside that room
export const metadata: Metadata = pageMeta({
  title: "Бесплатное пробное занятие по ивриту — LexIvrit",
  description: "Запишитесь на бесплатное пробное занятие: 45 минут онлайн, знакомство, диагностика уровня и план занятий.",
  path: "/trial",
})

export default function TrialPage(props: Parameters<typeof Home>[0]) {
  return <Home {...props} />
}
