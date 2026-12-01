export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { db } from "@/server/db";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getLevelLabel } from "@/lib/utils";
import { PlusCircle, SlidersHorizontal, Archive } from "lucide-react";
import { UnarchiveStudentButton } from "@/components/teacher/UnarchiveStudentButton";

export const metadata = { title: "Ученики" };

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>
}) {
  const session = await auth();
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
          _count: { select: { lessonAssignments: true } },
          lessonAssignments: {
            where: { status: "COMPLETED" },
            select: { id: true },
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
    if (["DALET", "HE"].includes(level)) return "Дalet–hэй";
    if (level === "YAEL") return "YAEL";
    return "Взрослые 20+";
  }

  return (
    <div className="p-5 max-w-2xl mx-auto space-y-5 pb-10">
      {/* Header */}
      <div className="pt-1">
        <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-foreground">Ученики</h1>
        <p className="text-sm text-muted-foreground mt-1">Профили, учебные цели и материалы учеников.</p>
      </div>

      {/* Section header + add button */}
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">Профили учеников</h2>
        <Button asChild className="bg-gray-900 hover:bg-gray-800 text-white rounded-xl font-semibold" size="sm">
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
            className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
              filter === key
                ? key === "archived"
                  ? "bg-orange-100 border-orange-300 text-orange-800"
                  : "bg-violet-100 border-violet-300 text-violet-800"
                : "bg-white border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      {students.length === 0 ? (
        <div className="text-center py-16 bg-white border rounded-2xl">
          {isArchived ? (
            <div className="space-y-2">
              <Archive className="h-10 w-10 mx-auto text-muted-foreground/40" />
              <p className="text-muted-foreground text-sm">Нет архивных учеников</p>
            </div>
          ) : (
            <>
              <p className="text-muted-foreground text-sm mb-4">Добавьте первого ученика</p>
              <Button asChild className="bg-gray-900 hover:bg-gray-800 text-white rounded-xl" size="sm">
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
            const completed = student.lessonAssignments.length;
            const total = student._count.lessonAssignments;
            return (
              <div
                key={student.id}
                className={`bg-white border rounded-2xl p-4 shadow-sm flex flex-col gap-3 ${isArchived ? "opacity-80" : ""}`}
              >
                {/* Avatar + name */}
                <Link href={`/teacher/students/${student.id}`} className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                  <div className="h-9 w-9 rounded-full bg-violet-100 flex items-center justify-center shrink-0">
                    <span className="text-sm font-bold text-violet-700">
                      {student.firstName.charAt(0)}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{student.firstName}</p>
                    <p className="text-xs text-muted-foreground truncate">{student.user.email}</p>
                  </div>
                </Link>

                {/* Program type */}
                <p className="text-xs text-muted-foreground leading-snug">
                  {getProgramType(student.currentLevel, student.isMinor)}
                </p>

                {isArchived ? (
                  <UnarchiveStudentButton studentId={student.id} />
                ) : (
                  <>
                    {/* Progress */}
                    <p className="text-xs text-muted-foreground">
                      Пройдено уроков{" "}
                      <span className="font-semibold text-foreground">
                        {completed} / {total}
                      </span>
                    </p>

                    {/* Select button */}
                    <Link
                      href={`/teacher/students/${student.id}`}
                      className="text-center text-sm font-semibold py-2 border rounded-xl hover:bg-muted/30 transition-colors text-foreground"
                    >
                      Выбрать
                    </Link>

                    {/* Settings icon */}
                    <Link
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
