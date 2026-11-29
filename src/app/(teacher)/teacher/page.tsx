export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { db } from "@/server/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import {
  Users, BookOpen, ClipboardList, Calendar,
  Sparkles, PlusCircle, ArrowRight, Clock,
  CheckCircle, AlertCircle, TrendingUp,
} from "lucide-react";
import { formatDateTime, getLevelLabel } from "@/lib/utils";

export const metadata = { title: "Панель управления" };

async function getDashboardData(teacherId: string) {
  const [
    activeStudents,
    draftLessons,
    pendingHomework,
    upcomingEvents,
    recentActivity,
    pendingInquiries,
  ] = await Promise.all([
    db.studentProfile.count({
      where: { teacherId, isActive: true, archivedAt: null },
    }),
    db.lesson.count({
      where: { status: "DRAFT", deletedAt: null },
    }),
    db.homeworkAssignment.count({
      where: {
        status: "SUBMITTED",
        student: { teacherId },
      },
    }),
    db.calendarEvent.findMany({
      where: {
        status: "SCHEDULED",
        startAt: { gte: new Date() },
        student: { teacherId },
      },
      include: {
        student: { select: { firstName: true, lastName: true } },
      },
      orderBy: { startAt: "asc" },
      take: 5,
    }),
    db.lessonAssignment.findMany({
      where: {
        completedAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        student: { teacherId },
      },
      include: {
        student: { select: { firstName: true, lastName: true } },
        lesson: { select: { titleRu: true } },
      },
      orderBy: { completedAt: "desc" },
      take: 5,
    }),
    db.inquiry.count({ where: { status: "NEW" } }),
  ]);

  return {
    activeStudents,
    draftLessons,
    pendingHomework,
    upcomingEvents,
    recentActivity,
    pendingInquiries,
  };
}

export default async function TeacherDashboard() {
  const session = await auth();
  const teacher = await db.teacherProfile.findUnique({
    where: { userId: session!.user.id },
  });

  if (!teacher) {
    return (
      <div className="p-8">
        <div className="max-w-2xl mx-auto text-center space-y-4">
          <h1 className="text-2xl font-bold">Добро пожаловать в Алеф · Студию иврита</h1>
          <p className="text-muted-foreground">Профиль преподавателя ещё не настроен.</p>
          <Button asChild>
            <Link href="/teacher/settings">Настроить профиль</Link>
          </Button>
        </div>
      </div>
    );
  }

  const data = await getDashboardData(teacher.id);

  const stats = [
    {
      title: "Активных учеников",
      value: data.activeStudents,
      icon: Users,
      href: "/teacher/students",
      color: "text-blue-600",
      bg: "bg-blue-50 dark:bg-blue-950/30",
    },
    {
      title: "На проверку",
      value: data.pendingHomework,
      icon: ClipboardList,
      href: "/teacher/homework",
      color: "text-amber-600",
      bg: "bg-amber-50 dark:bg-amber-950/30",
      urgent: data.pendingHomework > 0,
    },
    {
      title: "Черновики уроков",
      value: data.draftLessons,
      icon: BookOpen,
      href: "/teacher/lessons",
      color: "text-violet-600",
      bg: "bg-violet-50 dark:bg-violet-950/30",
    },
    {
      title: "Новые заявки",
      value: data.pendingInquiries,
      icon: AlertCircle,
      href: "/teacher/inquiries",
      color: "text-green-600",
      bg: "bg-green-50 dark:bg-green-950/30",
      urgent: data.pendingInquiries > 0,
    },
  ];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Панель управления</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Добро пожаловать! Здесь всё необходимое для управления обучением.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/teacher/ai">
              <Sparkles className="h-4 w-4" />
              ИИ-помощник
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/teacher/lessons/new">
              <PlusCircle className="h-4 w-4" />
              Новый урок
            </Link>
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Link key={stat.title} href={stat.href}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">{stat.title}</p>
                    <p className="text-3xl font-bold mt-1">{stat.value}</p>
                  </div>
                  <div className={`p-2 rounded-lg ${stat.bg}`}>
                    <stat.icon className={`h-5 w-5 ${stat.color}`} />
                  </div>
                </div>
                {stat.urgent && stat.value > 0 && (
                  <Badge variant="warning" className="mt-2 text-xs">
                    Требует внимания
                  </Badge>
                )}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming lessons */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base font-semibold">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-violet-600" />
                Ближайшие занятия
              </div>
            </CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/teacher/calendar" className="text-xs text-muted-foreground">
                Все <ArrowRight className="h-3 w-3 ml-1" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.upcomingEvents.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-sm text-muted-foreground">Нет запланированных занятий</p>
                <Button asChild variant="outline" size="sm" className="mt-3">
                  <Link href="/teacher/calendar">
                    <PlusCircle className="h-4 w-4 mr-1" />
                    Запланировать
                  </Link>
                </Button>
              </div>
            ) : (
              data.upcomingEvents.map((event) => (
                <div key={event.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                  <div className="p-2 rounded-lg bg-violet-100 dark:bg-violet-900/30">
                    <Clock className="h-4 w-4 text-violet-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {event.student.firstName} {event.student.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(event.startAt)}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-xs shrink-0">
                    {Math.round((event.endAt.getTime() - event.startAt.getTime()) / 60000)} мин
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent activity */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base font-semibold">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-green-600" />
                Последние действия
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.recentActivity.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-sm text-muted-foreground">Нет последних действий</p>
              </div>
            ) : (
              data.recentActivity.map((activity) => (
                <div key={activity.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                  <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {activity.student.firstName} {activity.student.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      Завершил: {activity.lesson.titleRu}
                    </p>
                  </div>
                  {activity.completedAt && (
                    <span className="text-xs text-muted-foreground shrink-0">
                      {new Date(activity.completedAt).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
                    </span>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick actions */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">Быстрые действия</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { href: "/teacher/students/new", icon: Users, label: "Добавить ученика", color: "text-blue-600" },
              { href: "/teacher/lessons/new", icon: BookOpen, label: "Создать урок", color: "text-violet-600" },
              { href: "/teacher/materials/upload", icon: TrendingUp, label: "Загрузить материал", color: "text-amber-600" },
              { href: "/teacher/ai", icon: Sparkles, label: "Создать с ИИ", color: "text-pink-600" },
            ].map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="flex flex-col items-center gap-2 p-4 rounded-xl border hover:border-primary/50 hover:bg-primary/5 transition-all group"
              >
                <action.icon className={`h-6 w-6 ${action.color} group-hover:scale-110 transition-transform`} />
                <span className="text-xs text-center font-medium text-muted-foreground group-hover:text-foreground">
                  {action.label}
                </span>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
