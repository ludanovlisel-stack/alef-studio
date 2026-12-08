import { internalToken } from "@/lib/internal-token"
import { siteUrl } from "@/server/services/notify"

export const courseGenPurpose = (courseId: string) => `course-gen:${courseId}`

/**
 * Fire the next link of the course generation chain; it answers at once and works after its own response.
 * The address comes from the site's settings (NEXTAUTH_URL), never from request headers, so the token can't be sent elsewhere.
 */
export async function kickCourseGeneration(courseId: string) {
  try {
    await fetch(siteUrl("/api/courses/generate-next"), {
      method: "POST",
      headers: { "content-type": "application/json", "x-internal-token": internalToken(courseGenPurpose(courseId)) },
      body: JSON.stringify({ courseId }),
    })
  } catch (err) {
    console.error("[course-gen] kick", err)
  }
}
