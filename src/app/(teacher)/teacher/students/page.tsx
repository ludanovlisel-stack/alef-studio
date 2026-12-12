export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { redirect } from "next/navigation"
import { db } from "@/server/db";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getLevelLabel } from "@/lib/utils";
import { programFromRows } from "@/lib/program-progress";
import { PlusCircle, SlidersHorizontal, Archive } from "lucide-react";
import { UnarchiveStudentButton } from "@/components/teacher/UnarchiveStudentButton";

export const metadata = { title: "Ученики" };

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>
}) {
  const session = await auth();
  // The page checks the role itself, not only the layout (audit 12.12.2026)
  if (session?.user?.role !== "TEACHER") redirect("/login");
  const sp = await searchParams;
  const filter = sp.filter ?? "all";

  const teacher = await db.teacherProfile.findUnique({
    where: { userId: session!.user.id },
  });

  const isArchived = filter === "archived"
  const baseWhere = { teacherId: teacher?.id ?? "", archivedAt: isArchived ? { not: null } : null };
  const filterWhere =
    filter === "minor"
      ? { isMinor: true }
      : filter === "adult"
      ? { age: { gte: 20 } }
      : {};

  const students = teacher
    ? await db.studentProfile.findMany({
        where: { ...baseWhere, ...filterWhere },
        include: {
          // The programme the student sees: the active course and the assigned lessons (see programFromRows)
          lessonAssignments: {
            select: { lessonId: true, status: true, lesson: { select: { status: true, deletedAt: true } } },
          },
          enrollments: {
            where: { isActive: true, course: { deletedAt: null } },
            orderBy: { enrolledAt: "desc" },
            take: 1,
            select: { course: { select: { lessons: { where: { lesson: { deletedAt: null, status: "PUBLISHED" } }, select: { lessonId: true } } } } },
          },
          user: { select: { email: true } },
        },
        orderBy: { enrolledAt: "desc" },
      })
    : [];

  function getProgramType(level: string, isMinor: boolean) {
    if (isMinor) return "Детская программа";
    if (level === "ZERO") return "с нуля";
    if (["ALEF", "ALEF_PLUS"].includes(level)) return "Алеф";
    if (["BET", "GIMEL"].includes(level)) return "Бет–Гимел";
    if (["DALET", "HE"].includes(level)) return "Далет–Хей";
    return "Взрослые 20+";
  }

  return (
    <div className="p-5 max-w-2xl mx-auto space-y-5 pb-10">
      {/* Header */}
      <div className="pt-1">
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Ученики</h1>
        <p className="text-small text-muted-foreground mt-1">Профили, учебные цели и материалы учеников.</p>
      </div>

      {/* Section header + add button */}
      <div className="flex items-center justify-between">
        <h2 className="text-body font-semibold">Профили учеников</h2>
        <Button asChild className="bg-gray-900 hover:bg-gray-800 text-white rounded-card font-semibold" size="sm">
          <Link href="/teacher/students/new">
            <PlusCircle className="h-4 w-4" />
            Новый ученик
          </Link>
        </Button>
      </div>

      {/* Filter chips */}
      <div className="flex gap-2 flex-wrap">
        {[
          { key: "all", label: "Все" },
          { key: "minor", label: "Дети" },
          { key: "adult", label: "Взрослые 20+" },
          { key: "archived", label: "Архив" },
        ].map(({ key, label }) => (
          <Link
            key={key}
            href={key === "all" ? "/teacher/students" : `/teacher/students?filter=${key}`}
            className={`px-3 py-1.5 rounded-full text-small font-medium border transition-colors ${
              filter === key
                ? key === "archived"
                  ? "bg-orange-100 border-orange-300 text-orange-800"
                  : "lx-btn-sand border-transparent"
                : "lx-btn-ghost"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      {students.length === 0 ? (
        <div className="text-center py-16 bg-white border rounded-card">
          {isArchived ? (
            <div className="space-y-2">
              <Archive className="h-10 w-10 mx-auto text-muted-foreground/40" />
              <p className="text-muted-foreground text-small">Нет архивных учеников</p>
            </div>
          ) : (
            <>
              <p className="text-muted-foreground text-small mb-4">Добавьте первого ученика</p>
              <Button asChild className="bg-gray-900 hover:bg-gray-800 text-white rounded-card" size="sm">
                <Link href="/teacher/students/new">
                  <PlusCircle className="h-4 w-4" />
                  Добавить ученика
                </Link>
              </Button>
            </>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {students.map((student) => {
            const { completed, total } = programFromRows(
              student.enrollments[0]?.course.lessons.map((l) => l.lessonId) ?? [],
              student.lessonAssignments,
            );
            return (
              <div
                key={student.id}
                className={`bg-white border rounded-card p-4 shadow-sm flex flex-col gap-3 ${isArchived ? "opacity-80" : ""}`}
              >
                {/* Avatar + name */}
                <Link href={`/teacher/students/${student.id}`} className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                  <div className="h-9 w-9 rounded-full bg-violet-100 flex items-center justify-center shrink-0">
                    <span className="text-small font-bold text-violet-700">
                      {student.firstName.charAt(0)}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-small truncate">{student.firstName}</p>
                    <p className="text-label text-muted-foreground truncate">{student.user.email}</p>
                  </div>
                </Link>

                {/* Program type */}
                <p className="text-label text-muted-foreground leading-snug">
                  {getProgramType(student.currentLevel, student.isMinor)}
                </p>

                {isArchived ? (
                  <UnarchiveStudentButton studentId={student.id} />
                ) : (
                  <>
                    {/* Progress */}
                    <p className="text-label text-muted-foreground">
                      Пройдено уроков{" "}
                      <span className="font-semibold text-foreground">
                        {completed} / {total}
                      </span>
                    </p>

                    {/* Select button */}
                    <Link
                      href={`/teacher/students/${student.id}`}
                      className="ds-press lx-btn-ghost rounded-full py-2 text-center text-small font-semibold"
                    >
                      Выбрать
                    </Link>

                    {/* Settings icon */}
                    <Link aria-label="Открыть карточку ученика"
                      href={`/teacher/students/${student.id}`}
                      className="text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <SlidersHorizontal className="h-4 w-4" />
                    </Link>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
