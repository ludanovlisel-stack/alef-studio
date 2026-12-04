import { db } from "@/server/db"

/** Deletes a lesson and everything that belongs only to it; links from homework, notes and events are cleared */
export async function removeLessonForever(lessonId: string) {
  const [exercises, flashcards, assignments] = await Promise.all([
    db.exercise.findMany({ where: { lessonId }, select: { id: true } }),
    db.flashcard.findMany({ where: { lessonId }, select: { id: true } }),
    db.lessonAssignment.findMany({ where: { lessonId }, select: { id: true } }),
  ])
  const exIds = exercises.map((e) => e.id)
  const fcIds = flashcards.map((f) => f.id)
  const asgIds = assignments.map((a) => a.id)

  await db.$transaction([
    db.exerciseAttempt.deleteMany({ where: { OR: [{ exerciseId: { in: exIds } }, { lessonAttempt: { assignmentId: { in: asgIds } } }] } }),
    db.lessonAttempt.deleteMany({ where: { assignmentId: { in: asgIds } } }),
    db.lessonAssignment.deleteMany({ where: { lessonId } }),
    db.flashcardProgress.deleteMany({ where: { flashcardId: { in: fcIds } } }),
    db.flashcard.deleteMany({ where: { lessonId } }),
    db.exercise.deleteMany({ where: { lessonId } }),
    db.lessonCoursePosition.deleteMany({ where: { lessonId } }),
    db.lessonBlock.deleteMany({ where: { lessonId } }),
    db.homeworkAssignment.updateMany({ where: { lessonId }, data: { lessonId: null } }),
    db.calendarEvent.updateMany({ where: { lessonId }, data: { lessonId: null } }),
    db.note.updateMany({ where: { lessonId }, data: { lessonId: null } }),
    db.lesson.delete({ where: { id: lessonId } }),
  ])

}
