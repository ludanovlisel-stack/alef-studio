// Each call writes one lesson (1–2 minutes), then calls itself for the next one
export const maxDuration = 300

import { NextRequest, NextResponse, after } from "next/server"
import { auth } from "@/auth"
import { checkInternalToken } from "@/lib/internal-token"
import { buildNextCourseLesson } from "@/server/services/lesson-builder"
import { courseGenPurpose, kickCourseGeneration } from "@/server/services/course-gen"
import { DEMO_READONLY_ERROR, isDemoTeacherUser } from "@/server/services/demo"

/** Starts (or continues) writing the waiting lessons of a course, one call per lesson */
export async function POST(req: NextRequest) {
  const { courseId } = (await req.json().catch(() => ({}))) as { courseId?: string }
  if (!courseId) return NextResponse.json({ error: "courseId" }, { status: 400 })
  if (!checkInternalToken(courseGenPurpose(courseId), req.headers.get("x-internal-token"))) {
    const session = await auth()
    if (session?.user?.role !== "TEACHER") return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    // Courses are shared with real students: the test cabinet cannot write them
    if (await isDemoTeacherUser(session.user.id)) return NextResponse.json({ error: DEMO_READONLY_ERROR }, { status: 403 })
  }
  const origin = req.nextUrl.origin
  after(async () => {
    const more = await buildNextCourseLesson(courseId)
    if (more) await kickCourseGeneration(origin, courseId)
  })
  return NextResponse.json({ ok: true }, { status: 202 })
}
