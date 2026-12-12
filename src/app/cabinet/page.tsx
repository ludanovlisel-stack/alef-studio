import type { Metadata } from "next"
import Home from "../page"

// The personal study: the way into the student's cabinet: the home page with the camera inside that room
export const metadata: Metadata = {
  title: { absolute: "Личный кабинет ученика — LexIvrit" },
  description: "Вход в личный кабинет ученика студии LexIvrit: уроки, задания, словарь и прогресс.",
  alternates: { canonical: "/cabinet" },
  robots: { index: false },
}

export default function CabinetPage(props: Parameters<typeof Home>[0]) {
  return <Home {...props} />
}
