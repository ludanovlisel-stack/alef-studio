import type { Metadata } from "next"
import { faqJsonLd, JsonLd, pageMeta } from "@/lib/seo"
import { FAQ } from "@/lib/public-faq"
import Home from "../page"

// The lounge with the sea view: questions and answers: the home page with the camera inside that room
export const metadata: Metadata = pageMeta({
  title: "Частые вопросы об уроках иврита — LexIvrit",
  description: "Ответы на частые вопросы: пробное занятие, формат уроков, личный кабинет, оплата, отмена и перенос.",
  path: "/faq",
})

export default function FaqPage(props: Parameters<typeof Home>[0]) {
  return (
    <>
      <JsonLd data={faqJsonLd(FAQ)} />
      <Home {...props} />
    </>
  )
}
