import type { Metadata } from "next"
import Home from "../page"

// The lounge with the sea view: questions and answers: the home page with the camera inside that room
export const metadata: Metadata = {
  title: { absolute: "Частые вопросы об уроках иврита — LexIvrit" },
  description: "Ответы на частые вопросы: пробное занятие, формат уроков, личный кабинет, оплата, отмена и перенос.",
  alternates: { canonical: "/faq" },
}

export default function FaqPage(props: Parameters<typeof Home>[0]) {
  return <Home {...props} />
}
