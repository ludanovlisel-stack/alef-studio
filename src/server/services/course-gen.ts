import { internalToken } from "@/lib/internal-token"

export const courseGenPurpose = (courseId: string) => `course-gen:${courseId}`

/** Fire the next link of the course generation chain; it answers at once and works after its own response */
export async function kickCourseGeneration(origin: string, courseId: string) {
  try {
    await fetch(`${origin}/api/courses/generate-next`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-internal-token": internalToken(courseGenPurpose(courseId)) },
      body: JSON.stringify({ courseId }),
    })
  } catch (err) {
    console.error("[course-gen] kick", err)
  }
}
