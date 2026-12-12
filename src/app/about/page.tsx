import type { Metadata } from "next"
import Home from "../page"

// The teacher's study: her portrait and her own words: the home page with the camera inside that room
export const metadata: Metadata = {
  title: { absolute: "Преподаватель иврита Лисэль — LexIvrit" },
  description: "Лисэль — преподаватель иврита, переводчик и создатель студии LexIvrit. Индивидуальные занятия для взрослых и детей.",
  alternates: { canonical: "/about" },
}

export default function AboutPage(props: Parameters<typeof Home>[0]) {
  return <Home {...props} />
}
