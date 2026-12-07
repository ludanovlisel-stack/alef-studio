import type { MetadataRoute } from "next"
import { SITE_URL } from "@/lib/site"
import { isStaging } from "@/lib/stage"

/** /robots.txt: search engines may show the public pages; cabinets and service pages stay out of search */
export default function robots(): MetadataRoute.Robots {
  // The test copy stays out of search completely
  if (isStaging()) return { rules: { userAgent: "*", disallow: "/" } }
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
