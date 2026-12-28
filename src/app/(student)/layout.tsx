export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { AppShell } from "@/components/layout/AppShell";
import { StudentProgramSidebar, type StudentProgramData } from "@/components/shell/StudentProgramSidebar";
import { getLevelLabel } from "@/lib/utils";
import { cabinetOf } from "@/lib/student-cabinet";
import { TesterSwitcherSlot } from "@/components/tester/TesterSwitcherSlot";
import { KidsShell } from "@/components/kids/KidsShell";
import { MissionsShell } from "@/components/missions/MissionsShell";
import { closedLabel } from "@/server/services/lesson-access";
import { loadStudentProgram } from "@/server/services/student-program";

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
      _count: { select: { schoolProgress: true } },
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
            },
          },
        },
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
    // The same programme as the cabinet, the route and the progress page count (loadStudentProgram):
    // lessons the teacher removed, drafts and archived lessons are not in it. Closed lessons say when they open.
    const program = await loadStudentProgram(profile.id);
    const access = program.access;
    const course = profile.enrollments[0]?.course ?? null;
    const details = new Map(
      (await db.lesson.findMany({
        where: { id: { in: program.items.map((i) => i.lessonId) } },
        select: { id: true, titleRu: true, durationMinutes: true },
      })).map((l) => [l.id, l]),
    );
    const lessons: StudentProgramData["lessons"] = program.items.flatMap((i) => {
      const l = details.get(i.lessonId);
      if (!l) return [];
      return [{
        lessonId: i.lessonId,
        title: l.titleRu,
        durationMinutes: l.durationMinutes,
        accessible: i.open,
        lockNote: i.open ? null : closedLabel(access, i.lessonId),
        status: i.status as StudentProgramData["lessons"][number]["status"],
      }];
    });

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
    <AppShell role="student" displayName={displayName} sidebar={sidebar} yaelPrep={profile?.yaelPrep} school={!!profile && (cabinetOf(profile) === "school" || !!(profile.schoolGrade || profile.bagrutTrack || profile._count.schoolProgress))}>
      {children}
    </AppShell>
    <TesterSwitcherSlot />
    </>
  );
}
