import type { Metadata } from "next"
import { pageMeta } from "@/lib/seo"
import Home from "../page"

// The library of the island: the learning platform: the home page with the camera inside that room
export const metadata: Metadata = pageMeta({
  title: "Платформа для изучения иврита: уроки, словарь и практика — LexIvrit",
  description: "Личный кабинет ученика: интерактивные уроки, личный словарь, практика, домашние задания и прогресс.",
  path: "/platform",
})

export default function PlatformPage(props: Parameters<typeof Home>[0]) {
  return <Home {...props} />
}
