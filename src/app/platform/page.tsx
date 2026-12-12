import type { Metadata } from "next"
import Home from "../page"

// The library of the island: the learning platform: the home page with the camera inside that room
export const metadata: Metadata = {
  title: { absolute: "Образовательная платформа LexIvrit — уроки, словарь и практика" },
  description: "Личный кабинет ученика: интерактивные уроки, личный словарь, практика, домашние задания и прогресс.",
  alternates: { canonical: "/platform" },
}

export default function PlatformPage(props: Parameters<typeof Home>[0]) {
  return <Home {...props} />
}
