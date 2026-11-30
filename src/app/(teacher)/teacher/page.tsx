export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { db } from "@/server/db";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { PlusCircle, Pencil, Play, Calendar, ChevronRight, CheckCircle, Clock } from "lucide-react";
import { getLevelLabel, formatDateTime } from "@/lib/utils";

export const metadata = { title: "Обзор" };

const MATERIAL_CATEGORIES = [
  { label: "Карточки слов",    labelHe: "כרטיסיות מילים", emoji: "🃏", bg: "bg-emerald-50 border-emerald-100", text: "text-emerald-800", href: "/teacher/flashcards" },
  { label: "Чтение",           labelHe: "קריאה",           emoji: "📖", bg: "bg-amber-50 border-amber-100",   text: "text-amber-800",   href: "/teacher/materials/list?search=чтение" },
  { label: "Разговор",         labelHe: "שיחה",             emoji: "💬", bg: "bg-rose-50 border-rose-100",     text: "text-rose-800",    href: "/teacher/materials/list?search=разговор" },
  { label: "Грамматика",       labelHe: "דקדוק",            emoji: "📝", bg: "bg-violet-50 border-violet-100", text: "text-violet-800",  href: "/teacher/materials/list?search=грамматика" },
  { label: "Мини-тесты",       labelHe: "בחנים",            emoji: "⭐", bg: "bg-sky-50 border-sky-100",       text: "text-sky-800",     href: "/teacher/diagnostics" },
  { label: "Домашние задания", labelHe: "שיעורי בית",       emoji: "🏠", bg: "bg-orange-50 border-orange-100", text: "text-orange-800",  href: "/teacher/homework" },
];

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
      <div className="p-8">
        <div className="max-w-2xl mx-auto text-center space-y-4">
          <h1 className="text-2xl font-bold">Добро пожаловать в Алеф · Студию иврита</h1>
          <p className="text-muted-foreground">Профиль преподавателя ещё не настроен.</p>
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
      select: { id: true, firstName: true, lastName: true, currentLevel: true },
      orderBy: { firstName: "asc" },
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
      take: 3,
    }),
    db.lessonAssignment.findMany({
      where: { student: { teacherId: teacher.id } },
      include: {
        student: { select: { firstName: true, lastName: true } },
        lesson: { select: { titleRu: true } },
      },
      orderBy: { assignedAt: "desc" },
      take: 5,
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

  const firstName = session?.user?.name?.split(" ")[0] ?? "Учитель";

  // Weekly goal: completed lessons this week
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1);
  weekStart.setHours(0, 0, 0, 0);

  const completedThisWeek = await db.lessonAssignment.count({
    where: {
      completedAt: { gte: weekStart },
      student: { teacherId: teacher.id },
    },
  });

  const weekGoal = 3;
  const weekProgress = Math.min(completedThisWeek, weekGoal);

  const today = new Date();
  const weekDays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

  return (
    <div className="p-5 max-w-2xl mx-auto space-y-6 pb-10">
      {/* Greeting */}
      <div className="pt-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Шалом, {firstName}!{" "}
          <span className="inline-block animate-spin-slow">☀️</span>
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Твой кабинет преподавателя иврита.</p>
      </div>

      {/* Age filter + quick links */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Pill filters */}
        <div className="flex gap-1 p-1 bg-white border shadow-sm rounded-full">
          <Link
            href="/teacher"
            className={`rounded-full px-4 py-1 text-sm font-medium transition-colors ${
              !group ? "bg-violet-100 text-violet-800" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Все
          </Link>
          <Link
            href="/teacher?group=children"
            className={`rounded-full px-4 py-1 text-sm font-medium transition-colors ${
              group === "children" ? "bg-violet-100 text-violet-800" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Дети
          </Link>
          <Link
            href="/teacher?group=adults"
            className={`rounded-full px-4 py-1 text-sm font-medium transition-colors ${
              group === "adults" ? "bg-violet-100 text-violet-800" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Взрослые 20+
          </Link>
        </div>

        <div className="flex items-center gap-3 ml-auto">
          <Link
            href="/teacher/students"
            className="text-sm font-medium text-emerald-600 hover:text-emerald-700 flex items-center gap-1.5 transition-colors border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 rounded-full px-3 py-1"
          >
            🔑 Доступ ученика
          </Link>
          <Button asChild variant="outline" size="sm" className="rounded-full">
            <Link href="/teacher/materials">
              <PlusCircle className="h-3.5 w-3.5" />
              Добавить материал
            </Link>
          </Button>
        </div>
      </div>

      {/* Current lesson card */}
      <div className="bg-white border rounded-2xl p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-xs bg-purple-50 text-purple-700 border border-purple-100 rounded-full px-3 py-1 font-medium">
            Текущий урок
          </span>
          {currentAssignment && (
            <span className="text-xs bg-gray-100 text-gray-600 rounded-full px-3 py-1 font-medium">
              {currentAssignment.student.firstName}
            </span>
          )}
        </div>

        {currentAssignment ? (
          <>
            <h2 className="text-xl font-bold text-foreground leading-snug">
              {currentAssignment.lesson.titleRu}
            </h2>
            {currentAssignment.lesson.titleHe && (
              <p className="text-muted-foreground hebrew-text mt-0.5" dir="rtl">
                {currentAssignment.lesson.titleHe}
              </p>
            )}
            <div className="flex items-center gap-3 text-sm text-muted-foreground mt-2">
              {currentAssignment.lesson.durationMinutes && (
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {currentAssignment.lesson.durationMinutes} мин
                </span>
              )}
              {currentAssignment.lesson.level && (
                <span>Уровень: {getLevelLabel(currentAssignment.lesson.level)}</span>
              )}
            </div>
            <div className="flex items-center justify-between mt-4">
              <Button
                asChild
                className="bg-gray-900 hover:bg-gray-800 text-white rounded-xl font-semibold"
              >
                <Link href={`/teacher/lessons/${currentAssignment.lesson.id}`}>
                  <Play className="h-4 w-4" />
                  Начать урок
                </Link>
              </Button>
              <Button asChild variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground">
                <Link href={`/teacher/lessons/${currentAssignment.lesson.id}`}>
                  <Pencil className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-muted-foreground text-sm mb-4">
              {students.length > 0
                ? "Нет активных уроков. Назначьте урок одному из учеников."
                : "Добавьте учеников, чтобы начать."}
            </p>
            <Button asChild className="bg-gray-900 hover:bg-gray-800 text-white rounded-xl font-semibold" size="sm">
              <Link href="/teacher/lessons/new">
                <PlusCircle className="h-4 w-4" />
                Создать урок
              </Link>
            </Button>
          </>
        )}
      </div>

      {/* Materials for class */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">Материалы для занятий</h2>
          <Link href="/teacher/materials" className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1">
            В библиотеку <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {MATERIAL_CATEGORIES.map((cat) => (
            <Link
              key={cat.label}
              href={cat.href}
              className={`rounded-xl border p-4 ${cat.bg} hover:shadow-sm transition-all group flex items-start justify-between`}
            >
              <div className="flex-1 min-w-0">
                <p className="text-xs text-muted-foreground mb-0.5 hebrew-text" dir="rtl">{cat.labelHe}</p>
                <p className={`font-bold text-sm ${cat.text} leading-snug`}>{cat.label}</p>
              </div>
              <span className="text-2xl ml-2 shrink-0 group-hover:scale-110 transition-transform origin-right">
                {cat.emoji}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Schedule */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">Расписание</h2>
          <Link href="/teacher/calendar" className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1">
            Все <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="bg-white border rounded-2xl divide-y overflow-hidden">
          {upcomingEvents.length === 0 ? (
            <div className="p-4 text-center text-sm text-muted-foreground">
              Нет запланированных занятий
            </div>
          ) : (
            upcomingEvents.map((event) => (
              <div key={event.id} className="flex items-center gap-3 p-4">
                <div className="p-2 rounded-xl bg-violet-50">
                  <Calendar className="h-4 w-4 text-violet-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {event.student.firstName} {event.student.lastName}
                  </p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(event.startAt)}</p>
                </div>
                <span className="text-xs text-muted-foreground shrink-0">
                  {Math.round((event.endAt.getTime() - event.startAt.getTime()) / 60000)} мин
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Weekly goal */}
      <section>
        <h2 className="text-lg font-semibold mb-3">Цель недели</h2>
        <div className="bg-white border rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">{weekProgress} из {weekGoal} уроков</span>
            <span className="text-muted-foreground">{Math.round((weekProgress / weekGoal) * 100)}%</span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-2 bg-gradient-to-r from-violet-400 to-purple-500 rounded-full transition-all"
              style={{ width: `${(weekProgress / weekGoal) * 100}%` }}
            />
          </div>
          {/* Week calendar */}
          <div className="flex justify-between pt-1">
            {weekDays.map((day, i) => {
              const dayDate = new Date(weekStart);
              dayDate.setDate(weekStart.getDate() + i);
              const isToday = dayDate.toDateString() === today.toDateString();
              const isPast = dayDate < today && !isToday;
              return (
                <div key={day} className="flex flex-col items-center gap-1">
                  <span className="text-[10px] text-muted-foreground">{day}</span>
                  <div
                    className={`w-7 h-7 rounded-full border flex items-center justify-center text-xs font-medium transition-colors ${
                      isToday
                        ? "bg-violet-100 border-violet-300 text-violet-700"
                        : isPast
                        ? "border-gray-200 text-muted-foreground/50"
                        : "border-gray-200 text-muted-foreground"
                    }`}
                  >
                    {dayDate.getDate()}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Student lessons list */}
      {recentAssignments.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold">Уроки ученика</h2>
            <Link href="/teacher/lessons" className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1">
              Все <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="bg-white border rounded-2xl divide-y overflow-hidden">
            {recentAssignments.map((a) => (
              <Link
                key={a.id}
                href={`/teacher/lessons/${a.lessonId}`}
                className="flex items-center gap-3 p-4 hover:bg-gray-50 transition-colors group"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate group-hover:text-violet-600 transition-colors">
                    {a.lesson.titleRu}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {a.student.firstName} {a.student.lastName}
                  </p>
                </div>
                {a.completedAt ? (
                  <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-full px-2.5 py-0.5 font-medium flex items-center gap-1 shrink-0">
                    <CheckCircle className="h-3 w-3" /> Пройден
                  </span>
                ) : (
                  <span className="text-xs bg-blue-50 text-blue-700 border border-blue-100 rounded-full px-2.5 py-0.5 font-medium shrink-0">
                    Новый
                  </span>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Quick links */}
      <section className="flex gap-3">
        <Link
          href="/teacher/lessons"
          className="flex-1 text-center text-sm text-violet-600 hover:text-violet-700 font-medium py-3 bg-violet-50 border border-violet-100 rounded-xl transition-colors hover:bg-violet-100"
        >
          Отчёт после урока
        </Link>
        <Link
          href="/teacher/notes"
          className="flex-1 text-center text-sm text-blue-600 hover:text-blue-700 font-medium py-3 bg-blue-50 border border-blue-100 rounded-xl transition-colors hover:bg-blue-100"
        >
          Заметки к уроку
        </Link>
      </section>
    </div>
  );
}
