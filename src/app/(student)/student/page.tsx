export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { db } from "@/server/db";
import { redirect } from "next/navigation";
import { formatDateTime } from "@/lib/utils";
import { closedLabel, studentLessonAccess } from "@/server/services/lesson-access";
import {
  FeedbackPanel, LessonCanvasHero, PlaylistPanel,
  type CanvasLesson, type FeedbackItem, type NoteItem,
} from "@/components/dashboard/StudentBento";

export const metadata = { title: "Мой кабинет" };

const dateFmt = (d: Date) => d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });

export default async function StudentDashboard() {
  const session = await auth();

  const student = await db.studentProfile.findUnique({
    where: { userId: session!.user.id },
    include: {
      lessonAssignments: {
        where: { status: { not: "SKIPPED" } },
        orderBy: [{ position: "asc" }, { assignedAt: "asc" }],
        include: {
          lesson: {
            select: {
              titleRu: true, descriptionRu: true, durationMinutes: true,
              _count: { select: { exercises: { where: { isActive: true } }, flashcards: { where: { isActive: true } } } },
            },
          },
        },
      },
      homeworks: {
        where: { status: { in: ["NOT_STARTED", "IN_PROGRESS", "NEEDS_REVISION", "OVERDUE"] } },
        orderBy: { dueDate: "asc" },
        take: 8,
      },
      calendarEvents: {
        where: { status: "SCHEDULED", startAt: { gte: new Date() } },
        orderBy: { startAt: "asc" },
        take: 1,
      },
      flashcardProgress: {
        where: { dueDate: { lte: new Date() } },
        select: { id: true },
        take: 200,
      },
    },
  });

  if (!student) {
    redirect("/login");
  }

  // Young children have their own cabinet with picture lessons and no diagnostic test
  if (student.isKid) redirect(student.kidAge === "teen" ? "/student/missions" : "/student/kids");

  // Redirect to diagnostic if student has never completed one
  const completedDiag = await db.diagnosticSession.findFirst({
    where: { studentId: student.id, status: "COMPLETED" },
    select: { id: true },
  });
  if (!completedDiag) {
    redirect("/student/diagnostic");
  }

  const [teacher, reviewed, notes] = await Promise.all([
    db.teacherProfile.findUnique({
      where: { id: student.teacherId },
      select: { phone: true, telegram: true, whatsapp: true, user: { select: { name: true } } },
    }),
    db.homeworkAssignment.findMany({
      where: { studentId: student.id, status: "REVIEWED", feedback: { not: null } },
      orderBy: { reviewedAt: "desc" },
      take: 5,
      select: { id: true, title: true, feedback: true, score: true, reviewedAt: true, updatedAt: true },
    }),
    // Only notes the student may see: shared by the teacher or written by the student
    db.note.findMany({
      where: {
        deletedAt: null,
        OR: [{ studentId: student.id, isShared: true }, { authorId: session!.user.id }],
      },
      orderBy: { updatedAt: "desc" },
      take: 6,
      select: { id: true, content: true, authorId: true, updatedAt: true },
    }),
  ]);

  const lessons = student.lessonAssignments;
  // Lessons open on the days of the classes: the current one is the first open lesson not yet passed
  const access = await studentLessonAccess(student.id);
  const isOpen = (a: (typeof lessons)[number]) => access.open.has(a.lessonId);
  const inProgress = lessons.findIndex((a) => isOpen(a) && a.status === "IN_PROGRESS");
  const pending = lessons.findIndex((a) => isOpen(a) && a.status === "PENDING");
  const lastOpen = lessons.findLastIndex(isOpen);
  const currentIdx = Math.max(0, inProgress >= 0 ? inProgress : pending >= 0 ? pending : lastOpen);
  const current = lessons[currentIdx];

  const canvas: CanvasLesson | null = current
    ? {
        lessonId: current.lessonId,
        title: current.lesson.titleRu,
        description: current.lesson.descriptionRu,
        durationMinutes: current.lesson.durationMinutes,
        exercises: current.lesson._count.exercises,
        flashcards: current.lesson._count.flashcards,
        status: current.status,
        index: currentIdx + 1,
        total: lessons.length,
        prevId: lessons[currentIdx - 1]?.lessonId ?? null,
        nextId: lessons[currentIdx + 1] && isOpen(lessons[currentIdx + 1]) ? lessons[currentIdx + 1].lessonId : null,
      }
    : null;

  const nextEvent = student.calendarEvents[0];
  const now = new Date();

  const feedback: FeedbackItem[] = reviewed.map((h) => ({
    id: h.id,
    title: h.title,
    feedback: h.feedback ?? "",
    score: h.score,
    date: dateFmt(h.reviewedAt ?? h.updatedAt),
  }));
  const noteItems: NoteItem[] = notes.map((n) => ({
    id: n.id,
    text: n.content.length > 280 ? `${n.content.slice(0, 280)}…` : n.content,
    date: dateFmt(n.updatedAt),
    fromTeacher: n.authorId !== session!.user.id,
  }));

  return (
    <div className="grid gap-1.5 lg:h-full lg:grid-rows-[minmax(320px,1fr)_minmax(300px,1fr)]">
      <LessonCanvasHero lesson={canvas} nextEvent={nextEvent ? formatDateTime(nextEvent.startAt) : null} />

      <div className="grid min-h-0 gap-1.5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <FeedbackPanel
          feedback={feedback}
          notes={noteItems}
          teacher={teacher ? { name: teacher.user.name ?? "Преподаватель", phone: teacher.phone, telegram: teacher.telegram, whatsapp: teacher.whatsapp } : null}
          studentInitial={student.firstName.trim()[0]?.toUpperCase() ?? "Я"}
        />
        <PlaylistPanel
          lessons={lessons.map((a) => ({
            assignmentId: a.id,
            lessonId: a.lessonId,
            title: a.lesson.titleRu,
            durationMinutes: a.lesson.durationMinutes,
            status: a.status,
            lockNote: isOpen(a) ? null : closedLabel(access, a.lessonId),
          }))}
          currentId={current?.id ?? null}
          homework={student.homeworks.map((h) => ({
            id: h.id,
            title: h.title,
            status: h.status,
            due: h.dueDate ? dateFmt(h.dueDate) : null,
            overdue: !!h.dueDate && h.dueDate < now,
          }))}
          flashcardsDue={student.flashcardProgress.length}
        />
      </div>
    </div>
  );
}
