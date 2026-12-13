import type { MetadataRoute } from "next"
import { SITE_URL } from "@/lib/site"

/** The public pages, in the order a visitor meets them (cabinets and service pages stay out, see robots.ts) */
const PAGES: Array<[path: string, changeFrequency: "monthly" | "yearly", priority: number]> = [
  ["/", "monthly", 1],
  ["/about", "monthly", 0.8],
  ["/how", "monthly", 0.8],
  ["/courses", "monthly", 0.8],
  ["/prices", "monthly", 0.8],
  ["/trial", "monthly", 0.8],
  ["/try", "monthly", 0.7],
  ["/platform", "monthly", 0.7],
  ["/faq", "monthly", 0.7],
  ["/translations", "monthly", 0.8],
  ["/privacy", "yearly", 0.3],
  ["/terms", "yearly", 0.3],
]

/** /sitemap.xml: the pages Google should know about */
export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map(([path, changeFrequency, priority]) => ({ url: `${SITE_URL}${path}`, changeFrequency, priority }))
}
