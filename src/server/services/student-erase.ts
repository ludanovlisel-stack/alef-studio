import { ownCards } from "@/server/services/own-words"
import { del, list } from "@vercel/blob"
import { db } from "@/server/db"
import { attachmentPrefix } from "@/server/services/attachments"

/**
 * Removes files from the Blob store. Never throws: the rows are already gone,
 * a file left behind must not turn a finished deletion into an error.
 */
export async function deleteBlobFiles(urls: string[]) {
  const unique = [...new Set(urls.filter(Boolean))]
  for (let i = 0; i < unique.length; i += 100) {
    try {
      await del(unique.slice(i, i + 100))
    } catch (err) {
      console.error("[blob] delete failed", err)
    }
  }
}

/** Every file under the student's folder, also uploads never tied to a message or homework */
async function studentBlobUrls(studentId: string) {
  const urls: string[] = []
  try {
    let cursor: string | undefined
    do {
      const page = await list({ prefix: attachmentPrefix(studentId), cursor, limit: 1000 })
      urls.push(...page.blobs.map((b) => b.url))
      cursor = page.hasMore ? page.cursor : undefined
    } while (cursor)
  } catch (err) {
    console.error("[blob] list failed", err)
  }
  return urls
}

/**
 * Deletes the student for good: every row that belongs to them, their sign-in, then their files.
 * Children go before parents, so lessons, tests and answers already done never block the deletion.
 */
export async function eraseStudent(studentId: string, userId: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true } })
  const files = await db.attachment.findMany({ where: { studentId }, select: { url: true } })

  await db.$transaction(async (tx) => {
    // Tests: answers → attempts → sessions
    await tx.diagnosticAnswer.deleteMany({ where: { attempt: { session: { studentId } } } })
    await tx.diagnosticAttempt.deleteMany({ where: { session: { studentId } } })
    await tx.diagnosticSession.deleteMany({ where: { studentId } })

    // Lessons: exercise answers → lesson attempts → assignments
    await tx.exerciseAttempt.deleteMany({ where: { studentId } })
    await tx.lessonAttempt.deleteMany({ where: { assignment: { studentId } } })
    await tx.lessonAssignment.deleteMany({ where: { studentId } })
    await tx.studyProgram.deleteMany({ where: { studentId } })
    await tx.enrollment.deleteMany({ where: { studentId } })

    // Homework, chat and their files
    await tx.attachment.deleteMany({ where: { studentId } })
    await tx.homeworkSubmission.deleteMany({ where: { homework: { studentId } } })
    await tx.homeworkAssignment.deleteMany({ where: { studentId } })
    await tx.message.deleteMany({ where: { studentId } })

    // Calendar, notes, progress
    await tx.lessonFeedback.deleteMany({ where: { studentId } })
    await tx.calendarEvent.deleteMany({ where: { studentId } })
    await tx.note.deleteMany({ where: { OR: [{ studentId }, { authorId: userId }] } })
    await tx.materialAssignment.deleteMany({ where: { studentId } })
    await tx.aiRecommendation.deleteMany({ where: { studentId } })
    await tx.progressRecord.deleteMany({ where: { studentId } })
    // The words the student saved themselves go with them; the lessons' cards stay
    const own = await tx.flashcard.findMany({ where: ownCards(studentId), select: { id: true } })
    await tx.flashcardProgress.deleteMany({ where: { studentId } })
    await tx.flashcard.deleteMany({ where: { id: { in: own.map((c) => c.id) } } })
    await tx.kidsProgress.deleteMany({ where: { studentId } })
    await tx.missionProgress.deleteMany({ where: { studentId } })
    await tx.kidsTestResult.deleteMany({ where: { studentId } })
    await tx.yaelAttempt.deleteMany({ where: { studentId } })
    await tx.schoolLessonProgress.deleteMany({ where: { studentId } })

    // Sign-in traces
    await tx.passwordReset.deleteMany({ where: { userId } })
    await tx.telegramLink.deleteMany({ where: { userId } })
    await tx.auditLog.deleteMany({ where: { userId } })
    await tx.marketingAiUsage.deleteMany({ where: { provider: { endsWith: `:${userId}` } } })
    if (user?.email) await tx.invitation.deleteMany({ where: { email: user.email } })

    await tx.studentProfile.delete({ where: { id: studentId } })
    await tx.user.delete({ where: { id: userId } })
  }, { timeout: 30_000 })

  const folder = await studentBlobUrls(studentId)
  await deleteBlobFiles([...files.map((f) => f.url), ...folder])
}
