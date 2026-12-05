import type { MetadataRoute } from "next"
import { SITE_URL } from "@/lib/site"

/** /robots.txt: search engines may show the public pages; cabinets and service pages stay out of search */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/teacher", "/student", "/api/", "/show/", "/student-access", "/forgot-password", "/reset-password", "/logout"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
