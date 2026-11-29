"use client";

import { usePathname } from "next/navigation";
import { ChevronRight, Menu } from "lucide-react";
import { cn } from "@/lib/utils";

interface HeaderProps {
  role: "teacher" | "student";
}

const teacherCrumbs: Record<string, string> = {
  "/teacher": "Обзор",
  "/teacher/lessons": "Уроки",
  "/teacher/students": "Ученики",
  "/teacher/analytics": "Аналитика",
  "/teacher/courses": "Курсы",
  "/teacher/materials": "Материалы",
  "/teacher/flashcards": "Карточки",
  "/teacher/ai": "ИИ-помощник",
  "/teacher/calendar": "Календарь",
  "/teacher/notes": "Заметки",
  "/teacher/homework": "Домашние задания",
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

export function Header({ role }: HeaderProps) {
  const pathname = usePathname();
  const crumbMap = role === "teacher" ? teacherCrumbs : studentCrumbs;

  // Find the best matching crumb (longest prefix match)
  const matchedKey = Object.keys(crumbMap)
    .filter((k) => pathname.startsWith(k))
    .sort((a, b) => b.length - a.length)[0];

  const pageName = matchedKey ? crumbMap[matchedKey] : "";
  const isRoot = matchedKey === `/${role}`;

  return (
    <header className="sticky top-0 z-30 flex h-12 items-center gap-2 border-b bg-foreground px-4">
      <button
        className="lg:hidden p-1.5 rounded-md text-background/70 hover:text-background hover:bg-white/10 transition-colors"
        aria-label="Меню"
      >
        <Menu className="h-4 w-4" />
      </button>

      {/* Breadcrumb */}
      <nav className="flex items-center gap-1 text-sm min-w-0">
        <span className="text-background/60 font-medium shrink-0">{rootLabel[role]}</span>
        {!isRoot && pageName && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-background/40 shrink-0" />
            <span className="text-background font-semibold truncate">{pageName}</span>
          </>
        )}
      </nav>

      <div className="ml-auto" />
    </header>
  );
}
