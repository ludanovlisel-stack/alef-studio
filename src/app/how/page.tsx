import type { Metadata } from "next"
import { pageMeta } from "@/lib/seo"
import Home from "../page"

// The lesson room of the island: how the lessons go: the home page with the camera inside that room
export const metadata: Metadata = pageMeta({
  title: "Как проходят онлайн-занятия по ивриту — LexIvrit",
  description: "Индивидуальные онлайн-уроки иврита по 60 минут: диагностика, программа, уроки и практика между занятиями.",
  path: "/how",
})

export default function HowPage(props: Parameters<typeof Home>[0]) {
  return <Home {...props} />
}
