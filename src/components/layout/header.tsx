"use client";

import { usePathname } from "next/navigation";
import { ChevronRight, Menu } from "lucide-react";
import { cn } from "@/lib/utils";

interface HeaderProps {
  role: "teacher" | "student";
  onMenuClick?: () => void;
}

const teacherCrumbs: Record<string, string> = {
  "/teacher": "Обзор",
  "/teacher/lessons": "Уроки",
  "/teacher/students": "Ученики",
  "/teacher/analytics": "Аналитика",
  "/teacher/courses": "Курсы",
  "/teacher/materials": "Библиотека",
  "/teacher/flashcards": "Мои материалы",
  "/teacher/ai": "Подготовка уроков",
  "/teacher/calendar": "Календарь",
  "/teacher/yael": "YAEL / YAELNET",
  "/teacher/review": "Повторение",
  "/teacher/homework": "Домашние задания",
  "/teacher/notes": "Заметки",
  "/teacher/settings": "Настройки",
  "/teacher/diagnostics": "Диагностика",
};

const studentCrumbs: Record<string, string> = {
  "/student": "Обзор",
  "/student/lessons": "Мои уроки",
  "/student/progress": "Прогресс",
  "/student/program": "Моя программа",
  "/student/materials": "Материалы",
  "/student/flashcards": "Личный словарь",
  "/student/homework": "Домашние задания",
  "/student/notes": "Мои заметки",
  "/student/calendar": "Календарь",
  "/student/settings": "Настройки",
};

const rootLabel: Record<"teacher" | "student", string> = {
  teacher: "Мой кабинет",
  student: "Мой кабинет",
};

export function Header({ role, onMenuClick }: HeaderProps) {
  const pathname = usePathname();
  const crumbMap = role === "teacher" ? teacherCrumbs : studentCrumbs;

  // Find the best matching crumb (longest prefix match)
  const matchedKey = Object.keys(crumbMap)
    .filter((k) => pathname.startsWith(k))
    .sort((a, b) => b.length - a.length)[0];

  const pageName = matchedKey ? crumbMap[matchedKey] : "";
  const isRoot = matchedKey === `/${role}`;

  return (
    <header className="sticky top-0 z-30 flex h-12 items-center gap-2 border-b border-white/30 bg-white/40 backdrop-blur-md px-4">
      <button
        onClick={onMenuClick}
        className="lg:hidden p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
        aria-label="Открыть меню"
      >
        <Menu className="h-4 w-4" />
      </button>

      {/* Breadcrumb */}
      <nav className="flex items-center gap-1 text-sm min-w-0">
        <span className="text-muted-foreground font-medium shrink-0">{rootLabel[role]}</span>
        {!isRoot && pageName && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
            <span className="text-foreground font-semibold truncate">{pageName}</span>
          </>
        )}
      </nav>

      <div className="ml-auto" />
    </header>
  );
}
