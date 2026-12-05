export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { AppShell } from "@/components/layout/AppShell";
import { StudentProgramSidebar, type StudentProgramData } from "@/components/shell/StudentProgramSidebar";
import { getLevelLabel } from "@/lib/utils";
import { TesterSwitcherSlot } from "@/components/tester/TesterSwitcherSlot";
import { KidsShell } from "@/components/kids/KidsShell";
import { MissionsShell } from "@/components/missions/MissionsShell";
import { closedLabel, studentLessonAccess } from "@/server/services/lesson-access";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user || session.user.role !== "STUDENT") {
    redirect("/login");
  }

  const profile = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      currentLevel: true,
      isKid: true,
      kidAge: true,
      yaelPrep: true,
      schoolGrade: true,
      bagrutTrack: true,
      enrollments: {
        where: { isActive: true, course: { deletedAt: null } },
        orderBy: { enrolledAt: "desc" },
        take: 1,
        select: {
          course: {
            select: {
              slug: true,
              isPublished: true,
              titleRu: true,
              descriptionRu: true,
              lessons: {
                where: { lesson: { deletedAt: null, status: "PUBLISHED" } },
                orderBy: { position: "asc" },
                select: { lessonId: true, lesson: { select: { titleRu: true, durationMinutes: true } } },
              },
            },
          },
        },
      },
      lessonAssignments: {
        where: { status: { not: "SKIPPED" } },
        orderBy: { position: "asc" },
        select: { id: true, lessonId: true, status: true, lesson: { select: { titleRu: true, durationMinutes: true } } },
      },
    },
  });

  // Young children get their own simple cabinet with picture lessons
  if (profile?.isKid && profile.kidAge === "teen") {
    return <><MissionsShell firstName={profile.firstName}>{children}</MissionsShell><TesterSwitcherSlot /></>;
  }
  if (profile?.isKid) {
    return <><KidsShell firstName={profile.firstName}>{children}</KidsShell><TesterSwitcherSlot /></>;
  }

  const displayName = profile
    ? `${profile.firstName} ${profile.lastName}`
    : session.user.email ?? undefined;

  let sidebar: React.ReactNode = null;
  if (profile) {
    // Lessons open on the days of the classes; the closed ones say when
    const access = await studentLessonAccess(profile.id);
    const lock = (lessonId: string) => access.open.has(lessonId)
      ? { accessible: true, lockNote: null }
      : { accessible: false, lockNote: closedLabel(access, lessonId) };
    const byLesson = new Map(profile.lessonAssignments.map((a) => [a.lessonId, a]));
    const course = profile.enrollments[0]?.course ?? null;
    const fromAssignment = (a: (typeof profile.lessonAssignments)[number]) => ({
      lessonId: a.lessonId,
      title: a.lesson.titleRu,
      durationMinutes: a.lesson.durationMinutes,
      ...lock(a.lessonId),
      status: a.status as StudentProgramData["lessons"][number]["status"],
    });
    const inCourse = new Set(course?.lessons.map((p) => p.lessonId));
    // Lessons the teacher assigned outside the course still belong to the student's programme and its progress
    const extra = course ? profile.lessonAssignments.filter((a) => !inCourse.has(a.lessonId)).map(fromAssignment) : [];
    const lessons: StudentProgramData["lessons"] = course
      ? [...course.lessons.map((p) => {
          const a = byLesson.get(p.lessonId);
          return {
            lessonId: p.lessonId,
            title: p.lesson.titleRu,
            durationMinutes: p.lesson.durationMinutes,
            ...lock(p.lessonId),
            status: (a?.status as StudentProgramData["lessons"][number]["status"]) ?? null,
          };
        }), ...extra]
      : profile.lessonAssignments.map(fromAssignment);

    sidebar = (
      <StudentProgramSidebar
        data={{
          firstName: profile.firstName,
          levelLabel: getLevelLabel(profile.currentLevel),
          course: course ? { title: course.titleRu, description: course.descriptionRu, slug: course.slug } : null,
          lessons,
        }}
      />
    );
  }

  return (
    <>
    <AppShell role="student" displayName={displayName} sidebar={sidebar} yaelPrep={profile?.yaelPrep} school={!!(profile?.schoolGrade || profile?.bagrutTrack)}>
      {children}
    </AppShell>
    <TesterSwitcherSlot />
    </>
  );
}
