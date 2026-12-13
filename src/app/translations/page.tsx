import type { Metadata } from "next"
import Home from "../page"
import { JsonLd, pageMeta } from "@/lib/seo"
import { SITE_URL } from "@/lib/site"

// Translations: the teacher's study with the order form: the home page with the camera inside that room
export const metadata: Metadata = pageMeta({
  title: "Перевод документов с иврита на русский и на иврит — LexIvrit",
  description: "Перевожу личные документы, дипломы, медицинские и юридические документы с иврита на русский и с русского на иврит. Пришлите фото документа — назову цену и срок.",
  path: "/translations",
})

const service = {
  "@context": "https://schema.org",
  "@type": "Service",
  name: "Перевод документов с иврита на русский и с русского на иврит",
  serviceType: "Перевод документов",
  url: `${SITE_URL}/translations`,
  provider: { "@id": `${SITE_URL}/about#teacher` },
  areaServed: "IL",
  availableLanguage: ["ru", "he"],
}

export default function TranslationsPage(props: Parameters<typeof Home>[0]) {
  return (
    <>
      <JsonLd data={service} />
      <Home {...props} />
    </>
  )
}
