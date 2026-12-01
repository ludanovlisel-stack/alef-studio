export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { db } from "@/server/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  BookOpen, Calendar, ClipboardList, CreditCard,
  TrendingUp, ChevronRight, Play, Clock, Star,
  CheckCircle, AlertCircle, Phone, MessageCircle,
} from "lucide-react";
import { getLevelLabel, formatDateTime } from "@/lib/utils";

export const metadata = { title: "Мой кабинет" };

export default async function StudentDashboard() {
  const session = await auth();

  const student = await db.studentProfile.findUnique({
    where: { userId: session!.user.id },
    include: {
      lessonAssignments: {
        where: { status: { in: ["PENDING", "IN_PROGRESS"] } },
        include: { lesson: { select: { titleRu: true, durationMinutes: true, level: true } } },
        orderBy: { assignedAt: "desc" },
        take: 3,
      },
      homeworks: {
        where: { status: { in: ["NOT_STARTED", "IN_PROGRESS", "NEEDS_REVISION"] } },
        orderBy: { dueDate: "asc" },
        take: 3,
      },
      calendarEvents: {
        where: {
          status: "SCHEDULED",
          startAt: { gte: new Date() },
        },
        orderBy: { startAt: "asc" },
        take: 1,
      },
      flashcardProgress: {
        where: { dueDate: { lte: new Date() } },
        take: 20,
      },
    },
  });

  if (!student) {
    redirect("/login");
  }

  const teacher = await db.teacherProfile.findUnique({
    where: { id: student.teacherId },
    include: { user: { select: { name: true, email: true } } },
  });

  // Redirect to diagnostic if student has never completed one
  const completedDiag = await db.diagnosticSession.findFirst({
    where: { studentId: student.id, status: "COMPLETED" },
    select: { id: true },
  });
  if (!completedDiag) {
    redirect("/student/diagnostic");
  }

  const nextEvent = student.calendarEvents[0];
  const dueHomework = student.homeworks.filter(
    (h) => h.dueDate && h.dueDate < new Date()
  );
  const upcomingHomework = student.homeworks.filter(
    (h) => !h.dueDate || h.dueDate >= new Date()
  );
  const flashcardsToReview = student.flashcardProgress.length;

  const levelColors: Record<string, string> = {
    ZERO: "bg-gray-100 text-gray-700 border-gray-200",
    ALEF: "bg-blue-100 text-blue-700 border-blue-200",
    ALEF_PLUS: "bg-indigo-100 text-indigo-700 border-indigo-200",
    BET: "bg-violet-100 text-violet-700 border-violet-200",
    GIMEL: "bg-purple-100 text-purple-700 border-purple-200",
    DALET: "bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200",
    HE: "bg-pink-100 text-pink-700 border-pink-200",
    YAEL: "bg-rose-100 text-rose-700 border-rose-200",
  };

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      {/* Welcome */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold">
            Шалом, {student.firstName}! 👋
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Продолжим изучение иврита
          </p>
        </div>
        <div className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl border font-medium text-xs sm:text-sm shrink-0 ${levelColors[student.currentLevel]}`}>
          {getLevelLabel(student.currentLevel)}
        </div>
      </div>

      {/* Continue button */}
      {student.lessonAssignments.length > 0 && (
        <Card className="bg-gradient-to-r from-violet-500 to-indigo-500 text-white border-0 shadow-lg">
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <p className="text-violet-100 text-sm font-medium">Продолжить обучение</p>
                <h2 className="text-base sm:text-xl font-bold leading-tight">{student.lessonAssignments[0].lesson.titleRu}</h2>
                <div className="flex items-center gap-2 text-violet-200 text-sm">
                  <Clock className="h-3 w-3 shrink-0" />
                  <span>{student.lessonAssignments[0].lesson.durationMinutes} мин</span>
                </div>
              </div>
              <Button
                asChild
                size="sm"
                className="bg-white text-violet-700 hover:bg-violet-50 shadow-md shrink-0"
              >
                <Link href={`/student/lessons/${student.lessonAssignments[0].id}`}>
                  <Play className="h-4 w-4 mr-1.5" />
                  Начать
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            icon: BookOpen,
            label: "Уроков назначено",
            value: student.lessonAssignments.length,
            color: "text-violet-600",
            bg: "bg-violet-50 dark:bg-violet-950/30",
            href: "/student/lessons",
          },
          {
            icon: ClipboardList,
            label: "Домашних заданий",
            value: student.homeworks.length,
            color: "text-amber-600",
            bg: "bg-amber-50 dark:bg-amber-950/30",
            href: "/student/homework",
            urgent: dueHomework.length > 0,
          },
          {
            icon: CreditCard,
            label: "Карточек к повторению",
            value: flashcardsToReview,
            color: "text-green-600",
            bg: "bg-green-50 dark:bg-green-950/30",
            href: "/student/flashcards",
          },
          {
            icon: Calendar,
            label: "Следующее занятие",
            value: nextEvent
              ? new Date(nextEvent.startAt).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })
              : "Не запланировано",
            color: "text-blue-600",
            bg: "bg-blue-50 dark:bg-blue-950/30",
            href: "/student/calendar",
            isText: true,
          },
        ].map((item) => (
          <Link key={item.label} href={item.href}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <div className={`p-2 rounded-lg ${item.bg}`}>
                    <item.icon className={`h-4 w-4 ${item.color}`} />
                  </div>
                  {item.urgent && (
                    <AlertCircle className="h-4 w-4 text-amber-500" />
                  )}
                </div>
                <p className={`font-bold ${item.isText ? "text-base" : "text-2xl"}`}>
                  {item.value}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">{item.label}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Assigned lessons */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-violet-600" />
              Мои уроки
            </CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/student/lessons" className="text-xs text-muted-foreground">
                Все <ChevronRight className="h-3 w-3 ml-1" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {student.lessonAssignments.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Уроки ещё не назначены
              </p>
            ) : (
              student.lessonAssignments.map((assignment) => (
                <Link
                  key={assignment.id}
                  href={`/student/lessons/${assignment.id}`}
                  className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors group"
                >
                  <div className="p-2 rounded-lg bg-violet-100 dark:bg-violet-900/30 shrink-0">
                    <Play className="h-3 w-3 text-violet-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate group-hover:text-violet-600 transition-colors">
                      {assignment.lesson.titleRu}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {assignment.lesson.durationMinutes} мин · {getLevelLabel(assignment.lesson.level)}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Homework */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-amber-600" />
              Домашние задания
            </CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/student/homework" className="text-xs text-muted-foreground">
                Все <ChevronRight className="h-3 w-3 ml-1" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {student.homeworks.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Нет домашних заданий
              </p>
            ) : (
              [...dueHomework, ...upcomingHomework].slice(0, 3).map((hw) => {
                const isOverdue = hw.dueDate && hw.dueDate < new Date();
                const statusColors: Record<string, string> = {
                  NOT_STARTED: "bg-gray-100 text-gray-700",
                  IN_PROGRESS: "bg-blue-100 text-blue-700",
                  NEEDS_REVISION: "bg-amber-100 text-amber-700",
                };

                return (
                  <Link
                    key={hw.id}
                    href={`/student/homework/${hw.id}`}
                    className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors group"
                  >
                    <div className={`p-2 rounded-lg shrink-0 ${isOverdue ? "bg-red-100" : "bg-amber-100 dark:bg-amber-900/30"}`}>
                      {isOverdue
                        ? <AlertCircle className="h-3 w-3 text-red-600" />
                        : <ClipboardList className="h-3 w-3 text-amber-600" />
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{hw.title}</p>
                      {hw.dueDate && (
                        <p className={`text-xs ${isOverdue ? "text-red-500" : "text-muted-foreground"}`}>
                          Срок: {new Date(hw.dueDate).toLocaleDateString("ru-RU")}
                          {isOverdue && " · Просрочено"}
                        </p>
                      )}
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[hw.status] ?? ""}`}>
                      {hw.status === "NOT_STARTED" ? "Не начато" : hw.status === "IN_PROGRESS" ? "В процессе" : "Нужно исправить"}
                    </span>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Next lesson */}
      {nextEvent && (
        <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/20 dark:border-blue-900">
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-blue-100 dark:bg-blue-900/30">
                <Calendar className="h-5 w-5 text-blue-600" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                  Следующее занятие
                </p>
                <p className="text-lg font-bold text-blue-800 dark:text-blue-200">
                  {formatDateTime(nextEvent.startAt)}
                </p>
              </div>
              <Button asChild variant="outline" size="sm" className="border-blue-300 text-blue-700 hover:bg-blue-100">
                <Link href="/student/calendar">Расписание</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Teacher contact */}
      {teacher && (teacher.phone || teacher.telegram || teacher.whatsapp) && (
        <Card className="border-violet-100 bg-violet-50/40 dark:bg-violet-950/10 dark:border-violet-900">
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-violet-700 dark:text-violet-400 uppercase tracking-wide mb-3">
              Связаться с преподавателем
            </p>
            <div className="flex flex-wrap gap-2">
              {teacher.phone && (
                <a
                  href={`tel:${teacher.phone}`}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-violet-200 dark:border-violet-800 text-sm font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors"
                >
                  <Phone className="h-3.5 w-3.5" />
                  {teacher.phone}
                </a>
              )}
              {teacher.telegram && (
                <a
                  href={`https://t.me/${teacher.telegram.replace(/^@/, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-violet-200 dark:border-violet-800 text-sm font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Telegram
                </a>
              )}
              {teacher.whatsapp && (
                <a
                  href={`https://wa.me/${teacher.whatsapp.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-violet-200 dark:border-violet-800 text-sm font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors"
                >
                  <Phone className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
