export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { db } from "@/server/db";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { getLevelLabel, formatDateTime } from "@/lib/utils";
import { ActivityPanel, MaterialsPanel, TeacherHero } from "@/components/dashboard/TeacherBento";

export const metadata = { title: "Обзор" };

export default async function TeacherDashboard({
  searchParams,
}: {
  searchParams: Promise<{ group?: string }>
}) {
  const session = await auth();
  const { group } = await searchParams;
  const ageFilter = group === "adults" ? false : group === "children" ? true : null;

  const teacher = await db.teacherProfile.findUnique({
    where: { userId: session!.user.id },
    select: { id: true },
  });

  if (!teacher) {
    return (
      <div className="flex min-h-full items-center justify-center rounded-[24px] bg-surface p-8">
        <div className="max-w-2xl text-center space-y-4">
          <h1 className="text-[28px] font-normal tracking-[-0.035em]">Добро пожаловать в Алеф · Студию иврита</h1>
          <p className="text-ink-2">Профиль преподавателя ещё не настроен.</p>
          <Button asChild><Link href="/teacher/settings">Настроить профиль</Link></Button>
        </div>
      </div>
    );
  }

  const [students, upcomingEvents, recentAssignments] = await Promise.all([
    db.studentProfile.findMany({
      where: {
        teacherId: teacher.id,
        isActive: true,
        archivedAt: null,
        ...(ageFilter !== null ? { isMinor: ageFilter } : {}),
      },
      select: { id: true },
      take: 10,
    }),
    db.calendarEvent.findMany({
      where: {
        status: "SCHEDULED",
        startAt: { gte: new Date() },
        student: { teacherId: teacher.id },
      },
      include: { student: { select: { firstName: true, lastName: true } } },
      orderBy: { startAt: "asc" },
      take: 6,
    }),
    db.lessonAssignment.findMany({
      where: { student: { teacherId: teacher.id } },
      include: {
        student: { select: { firstName: true, lastName: true } },
        lesson: { select: { titleRu: true } },
      },
      orderBy: { assignedAt: "desc" },
      take: 8,
    }),
  ]);

  // Current lesson = first in-progress assignment across all students
  const currentAssignment = await db.lessonAssignment.findFirst({
    where: { status: "IN_PROGRESS", student: { teacherId: teacher.id } },
    include: {
      lesson: { select: { titleRu: true, titleHe: true, durationMinutes: true, level: true, id: true } },
      student: { select: { firstName: true } },
    },
    orderBy: { assignedAt: "desc" },
  });

  // Weekly goal: completed lessons this week
  const weekStart = new Date();
  // The week starts on Sunday, as in Israel
  weekStart.setDate(weekStart.getDate() - weekStart.getDay());
  weekStart.setHours(0, 0, 0, 0);

  const completedThisWeek = await db.lessonAssignment.count({
    where: {
      completedAt: { gte: weekStart },
      student: { teacherId: teacher.id },
    },
  });

  const today = new Date();
  const weekDays = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"].map((label, i) => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    const isToday = d.toDateString() === today.toDateString();
    return { label, date: d.getDate(), today: isToday, past: d < today && !isToday };
  });

  return (
    <div className="grid gap-1.5 lg:h-full lg:grid-rows-[minmax(320px,1fr)_minmax(300px,1fr)]">
      <TeacherHero
        group={group === "children" ? "children" : group === "adults" ? "adults" : "all"}
        studentsCount={students.length}
        week={{ done: completedThisWeek, goal: 3 }}
        nextEvent={upcomingEvents[0] ? formatDateTime(upcomingEvents[0].startAt) : null}
        current={
          currentAssignment
            ? {
                lessonId: currentAssignment.lesson.id,
                title: currentAssignment.lesson.titleRu,
                titleHe: currentAssignment.lesson.titleHe,
                studentName: currentAssignment.student.firstName,
                durationMinutes: currentAssignment.lesson.durationMinutes,
                levelLabel: getLevelLabel(currentAssignment.lesson.level),
              }
            : null
        }
      />

      <div className="grid min-h-0 gap-1.5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ActivityPanel
          schedule={upcomingEvents.map((e) => ({
            id: e.id,
            studentName: `${e.student.firstName} ${e.student.lastName}`.trim(),
            when: formatDateTime(e.startAt),
            minutes: Math.round((e.endAt.getTime() - e.startAt.getTime()) / 60000),
          }))}
          recent={recentAssignments.map((a) => ({
            id: a.id,
            lessonId: a.lessonId,
            title: a.lesson.titleRu,
            studentName: `${a.student.firstName} ${a.student.lastName}`.trim(),
            completed: !!a.completedAt,
          }))}
        />
        <MaterialsPanel weekDays={weekDays} />
      </div>
    </div>
  );
}
