import type { Metadata } from "next"
import { pageMeta } from "@/lib/seo"
import Home from "../page"

// The teacher's study: her portrait and her own words: the home page with the camera inside that room
export const metadata: Metadata = pageMeta({
  title: "Лисэль — преподаватель иврита и переводчик в Израиле — LexIvrit",
  description: "Лисэль — преподаватель иврита, переводчик и создатель студии LexIvrit. Индивидуальные онлайн-занятия для взрослых и детей, живу в Израиле.",
  path: "/about",
})

export default function AboutPage(props: Parameters<typeof Home>[0]) {
  return <Home {...props} />
}
