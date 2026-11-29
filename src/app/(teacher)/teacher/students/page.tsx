export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { db } from "@/server/db";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PlusCircle, Search, UserPlus } from "lucide-react";
import { getLevelLabel } from "@/lib/utils";

export const metadata = { title: "Ученики" };

export default async function StudentsPage() {
  const session = await auth();
  const teacher = await db.teacherProfile.findUnique({
    where: { userId: session!.user.id },
  });

  const students = teacher
    ? await db.studentProfile.findMany({
        where: { teacherId: teacher.id, archivedAt: null },
        include: {
          user: { select: { email: true, emailVerified: true } },
          _count: {
            select: {
              lessonAssignments: true,
              homeworks: true,
            },
          },
        },
        orderBy: { enrolledAt: "desc" },
      })
    : [];

  const levelColors: Record<string, string> = {
    ZERO: "bg-gray-100 text-gray-700",
    ALEF: "bg-blue-100 text-blue-700",
    ALEF_PLUS: "bg-indigo-100 text-indigo-700",
    BET: "bg-violet-100 text-violet-700",
    GIMEL: "bg-purple-100 text-purple-700",
    DALET: "bg-fuchsia-100 text-fuchsia-700",
    HE: "bg-pink-100 text-pink-700",
    YAEL: "bg-rose-100 text-rose-700",
  };

  return (
    <div className="p-6 space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Ученики</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {students.length} {students.length === 1 ? "активный ученик" : "активных ученика"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/teacher/students/invite">
              <UserPlus className="h-4 w-4" />
              Пригласить
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/teacher/students/new">
              <PlusCircle className="h-4 w-4" />
              Добавить ученика
            </Link>
          </Button>
        </div>
      </div>

      {students.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 space-y-4">
            <div className="p-4 rounded-full bg-violet-50 dark:bg-violet-950/30">
              <UserPlus className="h-8 w-8 text-violet-600" />
            </div>
            <div className="text-center">
              <h3 className="font-semibold text-lg">Нет учеников</h3>
              <p className="text-muted-foreground text-sm mt-1">
                Добавьте первого ученика, чтобы начать работу
              </p>
            </div>
            <Button asChild>
              <Link href="/teacher/students/new">
                <PlusCircle className="h-4 w-4" />
                Добавить ученика
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {students.map((student) => (
            <Link key={student.id} href={`/teacher/students/${student.id}`}>
              <Card className="hover:shadow-md transition-all cursor-pointer group h-full">
                <CardContent className="p-5">
                  <div className="flex items-start gap-4">
                    <div className="h-12 w-12 rounded-full bg-gradient-to-br from-violet-400 to-indigo-500 flex items-center justify-center shrink-0 shadow-sm">
                      <span className="text-white text-lg font-bold">
                        {student.firstName.charAt(0)}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold truncate group-hover:text-violet-600 transition-colors">
                          {student.firstName} {student.lastName}
                        </h3>
                        <Badge
                          className={`text-xs shrink-0 ${levelColors[student.currentLevel] ?? ""}`}
                        >
                          {getLevelLabel(student.currentLevel)}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {student.user.email}
                      </p>
                      <div className="flex items-center gap-4 mt-3">
                        <div className="text-center">
                          <p className="text-lg font-bold">{student._count.lessonAssignments}</p>
                          <p className="text-xs text-muted-foreground">уроков</p>
                        </div>
                        <div className="h-8 border-r" />
                        <div className="text-center">
                          <p className="text-lg font-bold">{student._count.homeworks}</p>
                          <p className="text-xs text-muted-foreground">заданий</p>
                        </div>
                        <div className="h-8 border-r" />
                        <div className="text-center">
                          <div className={`inline-flex h-2 w-2 rounded-full ${student.isActive ? "bg-green-500" : "bg-gray-300"}`} />
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {student.isActive ? "активен" : "неактивен"}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
