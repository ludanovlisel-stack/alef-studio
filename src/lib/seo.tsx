import type { Metadata } from "next"
import { SITE_URL } from "@/lib/site"
import { PAY_PLANS } from "@/lib/payments"

const SITE_NAME = "LexIvrit · Студия иврита"
const OG_IMAGE = { url: "/opengraph-image.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "LexIvrit · Студия иврита — индивидуальные уроки иврита онлайн" }

/**
 * The metadata of a public page: its own title and description for search, its canonical address
 * and the same title and description on the link card in WhatsApp, Telegram and Facebook
 * (the picture is the site's opengraph-image: an openGraph set here replaces the inherited one, picture included).
 */
export function pageMeta({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", locale: "ru_RU", siteName: SITE_NAME, title, description, url: path, images: [OG_IMAGE] },
  }
}

/**
 * What search engines read about the studio (schema.org): the studio, its teacher and the prices.
 * Only what is true today and already said on the site: no ratings, reviews or invented numbers.
 */
export function studioJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "EducationalOrganization",
        "@id": `${SITE_URL}/#studio`,
        name: "LexIvrit",
        alternateName: "Студия иврита LexIvrit",
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/world/fox-mark.webp`,
        image: `${SITE_URL}/opengraph-image.jpg`,
        description: "Индивидуальные уроки иврита онлайн для взрослых и детей от 6 лет: для жизни, учёбы и работы в Израиле.",
        address: { "@type": "PostalAddress", addressLocality: "Петах-Тиква", addressCountry: "IL" },
        areaServed: "Онлайн",
        availableLanguage: ["ru", "he"],
        founder: { "@id": `${SITE_URL}/about#teacher` },
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "Уроки иврита онлайн",
          itemListElement: Object.values(PAY_PLANS).map((p) => ({
            "@type": "Offer",
            name: p.title,
            description: p.note,
            price: p.price,
            priceCurrency: "ILS",
            url: `${SITE_URL}/prices`,
          })),
        },
      },
      {
        "@type": "Person",
        "@id": `${SITE_URL}/about#teacher`,
        name: "Лисэль",
        jobTitle: "Преподаватель иврита, переводчик",
        url: `${SITE_URL}/about`,
        worksFor: { "@id": `${SITE_URL}/#studio` },
        knowsLanguage: ["he", "ru"],
      },
    ],
  }
}

/** The questions of the FAQ page as schema.org FAQPage */
export function faqJsonLd(faq: ReadonlyArray<{ q: string; a: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  }
}

/** A JSON-LD block; «<» is escaped so no text inside can close the script */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
}
