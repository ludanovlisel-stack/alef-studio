export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { AppShell } from "@/components/layout/AppShell";
import { TeacherProgramSidebar } from "@/components/shell/TeacherProgramSidebar";
import { getLevelLabel } from "@/lib/utils";
import { TesterSwitcherSlot } from "@/components/tester/TesterSwitcherSlot";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user || session.user.role !== "TEACHER") {
    redirect("/login");
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, teacherProfile: { select: { id: true } } },
  });
  const teacherId = user?.teacherProfile?.id;

  const [students, lessons, courses, homeworkToReview] = await Promise.all([
    teacherId
      ? db.studentProfile.findMany({
          where: { teacherId, archivedAt: null },
          orderBy: { firstName: "asc" },
          select: {
            id: true, firstName: true, lastName: true, currentLevel: true,
            _count: { select: { lessonAssignments: { where: { status: { in: ["PENDING", "IN_PROGRESS"] } } } } },
          },
        })
      : Promise.resolve([]),
    db.lesson.findMany({
      where: { authorId: session.user.id, deletedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 40,
      select: { id: true, titleRu: true, level: true, status: true },
    }),
    db.course.findMany({
      where: { deletedAt: null },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, titleRu: true, level: true, _count: { select: { lessons: true } } },
    }),
    teacherId
      ? db.homeworkAssignment.count({ where: { status: "SUBMITTED", student: { teacherId } } })
      : Promise.resolve(0),
  ]);

  const displayName = user?.name ?? session.user.email ?? undefined;

  return (
    <>
    <AppShell
      role="teacher"
      displayName={displayName}
      sidebar={
        <TeacherProgramSidebar
          data={{
            firstName: (user?.name ?? "").split(" ")[0] || "учитель",
            students: students.map((s) => ({
              id: s.id,
              name: `${s.firstName} ${s.lastName}`.trim(),
              level: s.currentLevel,
              levelLabel: getLevelLabel(s.currentLevel),
              activeLessons: s._count.lessonAssignments,
            })),
            lessons: lessons.map((l) => ({ id: l.id, title: l.titleRu, levelLabel: getLevelLabel(l.level), status: l.status })),
            courses: courses.map((c) => ({ id: c.id, title: c.titleRu, levelLabel: getLevelLabel(c.level), lessons: c._count.lessons })),
            homeworkToReview,
          }}
        />
      }
    >
      {children}
    </AppShell>
    <TesterSwitcherSlot />
    </>
  );
}
