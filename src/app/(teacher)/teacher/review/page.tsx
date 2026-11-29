export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Play, BookOpen, RefreshCw } from "lucide-react";

export const metadata = { title: "Повторение" };

export default async function TeacherReviewPage() {
  const session = await auth();
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login");

  const teacher = await db.teacherProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!teacher) redirect("/teacher");

  const students = await db.studentProfile.findMany({
    where: { teacherId: teacher.id, isActive: true, archivedAt: null },
    select: { id: true, firstName: true, lastName: true },
    orderBy: { firstName: "asc" },
  });

  const now = new Date();

  // For each student, get flashcard progress stats
  const studentStats = await Promise.all(
    students.map(async (s) => {
      const [dueToday, needMore, known] = await Promise.all([
        db.flashcardProgress.count({
          where: { studentId: s.id, dueDate: { lte: now }, repetitions: { lt: 3 } },
        }),
        db.flashcardProgress.count({
          where: { studentId: s.id, repetitions: { gte: 1, lt: 5 } },
        }),
        db.flashcardProgress.count({
          where: { studentId: s.id, repetitions: { gte: 5 } },
        }),
      ]);
      return { student: s, dueToday, needMore, known };
    })
  );

  return (
    <div className="p-5 max-w-2xl mx-auto space-y-6 pb-10">
      <div className="pt-1">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Повторение
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Слова, отмеченные во время занятий.
        </p>
      </div>

      {studentStats.length === 0 ? (
        <div className="bg-white border rounded-2xl p-8 text-center shadow-sm">
          <BookOpen className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">Нет активных учеников</p>
        </div>
      ) : (
        <div className="space-y-4">
          {studentStats.map(({ student, dueToday, needMore, known }) => (
            <div key={student.id} className="bg-white border rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-full bg-amber-100 flex items-center justify-center shrink-0 text-sm font-bold text-amber-800">
                  {student.firstName[0]}
                </div>
                <h2 className="font-semibold">
                  {student.firstName} {student.lastName}
                </h2>
              </div>

              {/* Повторить сегодня */}
              <div className="border rounded-xl p-4 space-y-2.5">
                <div className="flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 text-violet-500" />
                  <span className="font-medium text-sm">Повторить сегодня</span>
                  {dueToday > 0 && (
                    <span className="ml-auto text-xs bg-violet-100 text-violet-700 font-semibold rounded-full px-2 py-0.5">
                      {dueToday}
                    </span>
                  )}
                </div>
                {dueToday > 0 ? (
                  <Button
                    asChild
                    size="sm"
                    className="bg-gray-900 hover:bg-gray-800 text-white rounded-lg font-semibold"
                  >
                    <Link href={`/teacher/students/${student.id}`}>
                      <Play className="h-3.5 w-3.5" />
                      Повторить
                    </Link>
                  </Button>
                ) : (
                  <p className="text-xs text-muted-foreground">Нет слов для повторения сегодня</p>
                )}
              </div>

              {/* Ещё повторить */}
              {needMore > 0 && (
                <div className="border rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 text-amber-500" />
                    <span className="font-medium text-sm">Ещё повторить</span>
                    <span className="ml-auto text-xs bg-amber-100 text-amber-700 font-semibold rounded-full px-2 py-0.5">
                      {needMore}
                    </span>
                  </div>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="rounded-lg font-semibold"
                  >
                    <Link href={`/teacher/students/${student.id}`}>
                      <Play className="h-3.5 w-3.5" />
                      Повторить
                    </Link>
                  </Button>
                </div>
              )}

              {/* Знакомые слова */}
              {known > 0 && (
                <div className="border rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500 text-sm">✓</span>
                    <span className="font-medium text-sm">Знакомые слова</span>
                    <span className="ml-auto text-xs bg-emerald-100 text-emerald-700 font-semibold rounded-full px-2 py-0.5">
                      {known}
                    </span>
                  </div>
                  <Link
                    href={`/teacher/flashcards`}
                    className="text-xs text-violet-600 hover:text-violet-700 font-medium"
                  >
                    Открыть карточки слов →
                  </Link>
                </div>
              )}

              {dueToday === 0 && needMore === 0 && known === 0 && (
                <p className="text-xs text-muted-foreground text-center py-2">
                  Нет данных о карточках слов
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
