"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Users, BookOpen, Library,
  ClipboardList, CreditCard, FileText, BarChart2,
  Sparkles, Settings, LogOut, Globe, GraduationCap,
  Home, Target, BookMarked, TrendingUp, CalendarDays, RefreshCw,
  ChevronRight, FlaskConical,
} from "lucide-react";

type Locale = "ru" | "he";

interface NavItem {
  href: string;
  label: string;
  labelHe: string;
  icon: React.ElementType;
}

interface NavGroup {
  label: string;
  labelHe: string;
  items: NavItem[];
}

interface SidebarProps {
  role: "teacher" | "student";
  studentName?: string;
  teacherName?: string;
  onNavClick?: () => void;
  forceExpanded?: boolean;
}

const teacherGroups: NavGroup[] = [
  {
    label: "Кабинет",
    labelHe: "הלוח שלי",
    items: [
      { href: "/teacher",           label: "Обзор",          labelHe: "סקירה",           icon: LayoutDashboard },
      { href: "/teacher/lessons",   label: "Мои уроки",      labelHe: "השיעורים שלי",    icon: BookOpen },
      { href: "/teacher/students",    label: "Ученики",         labelHe: "תלמידים",         icon: Users },
      { href: "/teacher/diagnostics",label: "Диагностика",    labelHe: "אבחון",            icon: FlaskConical },
      { href: "/teacher/analytics",  label: "Прогресс",       labelHe: "התקדמות",         icon: TrendingUp },
      { href: "/teacher/courses",   label: "План ученика",    labelHe: "תוכנית תלמיד",    icon: GraduationCap },
    ],
  },
  {
    label: "Практика",
    labelHe: "תרגול",
    items: [
      { href: "/teacher/materials",  label: "Библиотека",       labelHe: "ספרייה",         icon: Library },
      { href: "/teacher/flashcards", label: "Материалы",        labelHe: "החומרים שלי",    icon: FileText },
      { href: "/teacher/ai",         label: "Подготовка",       labelHe: "הכנת שיעורים",   icon: Sparkles },
      { href: "/teacher/calendar",   label: "Календарь",        labelHe: "לוח שנה",         icon: CalendarDays },
      { href: "/teacher/review",     label: "Повторение",       labelHe: "חזרה",             icon: RefreshCw },
      { href: "/teacher/homework",   label: "Д/З",              labelHe: "שיעורי בית",      icon: ClipboardList },
    ],
  },
];

const studentGroups: NavGroup[] = [
  {
    label: "Кабинет",
    labelHe: "הלוח שלי",
    items: [
      { href: "/student",           label: "Обзор",              labelHe: "סקירה",            icon: Home },
      { href: "/student/lessons",   label: "Мои уроки",          labelHe: "השיעורים שלי",     icon: BookOpen },
      { href: "/student/progress",  label: "Прогресс",           labelHe: "ההתקדמות שלי",     icon: BarChart2 },
      { href: "/student/program",   label: "Программа",          labelHe: "התוכנית שלי",      icon: Target },
    ],
  },
  {
    label: "Практика",
    labelHe: "תרגול",
    items: [
      { href: "/student/materials",  label: "Материалы",        labelHe: "חומרי לימוד",    icon: BookMarked },
      { href: "/student/flashcards", label: "Словарь",          labelHe: "אוצר מילים",     icon: CreditCard },
      { href: "/student/homework",   label: "Д/З",              labelHe: "שיעורי בית",     icon: ClipboardList },
      { href: "/student/notes",      label: "Заметки",          labelHe: "ההערות שלי",     icon: FileText },
    ],
  },
];

export function Sidebar({ role, studentName, teacherName, onNavClick, forceExpanded }: SidebarProps) {
  const pathname = usePathname();
  const groups = role === "teacher" ? teacherGroups : studentGroups;
  const displayName = role === "teacher" ? teacherName : studentName;

  const [locale, setLocale] = useState<Locale>("ru");
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const savedLang = localStorage.getItem("lang") as Locale | null;
    if (savedLang === "ru" || savedLang === "he") setLocale(savedLang);
    const savedExpanded = localStorage.getItem("sidebar-expanded");
    if (savedExpanded === "true") setExpanded(true);
  }, []);

  function switchLocale(next: Locale) {
    setLocale(next);
    localStorage.setItem("lang", next);
  }

  function toggleExpanded() {
    const next = !expanded;
    setExpanded(next);
    localStorage.setItem("sidebar-expanded", String(next));
  }

  function isActive(href: string) {
    if (href === "/teacher" || href === "/student") return pathname === href;
    return pathname.startsWith(href);
  }

  const isHe = locale === "he";
  const allItems = groups.flatMap((g) => g.items);

  if (!expanded && !forceExpanded) {
    return (
      <div className="flex flex-col h-full w-16 bg-zinc-900 shrink-0">
        {/* Logo */}
        <div className="flex items-center justify-center py-5 border-b border-zinc-800">
          <button
            onClick={toggleExpanded}
            className="w-9 h-9 rounded-xl bg-violet-500 flex items-center justify-center hover:bg-violet-400 transition-colors"
            title="Развернуть меню"
          >
            <span className="text-white font-bold text-lg">א</span>
          </button>
        </div>

        {/* Icons */}
        <nav className="flex-1 flex flex-col items-center gap-1 px-2 py-4 overflow-y-auto">
          {allItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              title={isHe ? item.labelHe : item.label}
              onClick={onNavClick}
              className={cn(
                "flex items-center justify-center w-10 h-10 rounded-xl transition-all",
                isActive(item.href)
                  ? "bg-violet-500/20 text-violet-300"
                  : "text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800"
              )}
            >
              <item.icon className="h-[18px] w-[18px]" />
            </Link>
          ))}
        </nav>

        {/* Bottom */}
        <div className="flex flex-col items-center gap-1 px-2 py-4 border-t border-zinc-800">
          <Link
            href={role === "teacher" ? "/teacher/settings" : "/student/settings"}
            title="Настройки"
            className="flex items-center justify-center w-10 h-10 rounded-xl text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-all"
          >
            <Settings className="h-[18px] w-[18px]" />
          </Link>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            title="Выйти"
            className="flex items-center justify-center w-10 h-10 rounded-xl text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-all"
          >
            <LogOut className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>
    );
  }

  // Expanded sidebar
  return (
    <div className={cn("flex flex-col h-full w-[260px] bg-zinc-900 shrink-0", isHe && "font-hebrew")}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-zinc-800">
        <div className="w-9 h-9 rounded-xl bg-violet-500 flex items-center justify-center shrink-0">
          <span className="text-white font-bold text-lg">א</span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-bold text-sm text-white leading-tight">
            {isHe ? "אלף." : "Алеф."}
          </div>
          <div className="text-xs text-zinc-400 leading-tight">
            {isHe ? "סטודיו לעברית" : "студия иврита"}
          </div>
        </div>
        <button
          onClick={toggleExpanded}
          className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
          title="Свернуть меню"
        >
          <ChevronRight className="h-4 w-4 rotate-180" />
        </button>
      </div>

      {/* Nav */}
      <nav className={cn("flex-1 px-3 py-4 overflow-y-auto space-y-5")} dir={isHe ? "rtl" : "ltr"}>
        {groups.map((group) => (
          <div key={group.label}>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-600 px-3 mb-1.5">
              {isHe ? group.labelHe : group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavClick}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all",
                    isActive(item.href)
                      ? "bg-violet-500/15 text-violet-300"
                      : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{isHe ? item.labelHe : item.label}</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom */}
      <div className="px-3 py-4 border-t border-zinc-800 space-y-1">
        {/* Language toggle */}
        <div className="flex items-center gap-1 p-1 bg-zinc-800 rounded-lg mb-2">
          <button
            onClick={() => switchLocale("ru")}
            className={cn(
              "flex-1 text-xs font-semibold py-1.5 rounded-md transition-all",
              locale === "ru"
                ? "bg-zinc-700 text-white"
                : "text-zinc-500 hover:text-zinc-300"
            )}
          >
            RU
          </button>
          <button
            onClick={() => switchLocale("he")}
            dir="rtl"
            className={cn(
              "flex-1 text-xs font-semibold py-1.5 rounded-md transition-all",
              locale === "he"
                ? "bg-zinc-700 text-white"
                : "text-zinc-500 hover:text-zinc-300"
            )}
          >
            עב
          </button>
        </div>

        {role === "teacher" && (
          <Link href="/" onClick={onNavClick} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-all">
            <Globe className="h-4 w-4 shrink-0" />
            <span className="truncate">{isHe ? "אתר הסטודיו" : "Сайт студии"}</span>
          </Link>
        )}
        <Link
          href={role === "teacher" ? "/teacher/settings" : "/student/settings"}
          onClick={onNavClick}
          className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-all"
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span className="truncate">{isHe ? "הגדרות" : "Настройки"}</span>
        </Link>

        <div className="flex items-center gap-3 px-3 py-2 mt-1 rounded-xl bg-zinc-800">
          <div className="h-8 w-8 rounded-full bg-violet-500/30 flex items-center justify-center shrink-0 text-sm font-bold text-violet-200 select-none">
            {(displayName ?? "П")[0].toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-zinc-200 truncate">{displayName ?? "Пользователь"}</p>
            <p className="text-xs text-zinc-500">
              {role === "teacher" ? "Преподаватель" : "Ученик"}
            </p>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            title="Выйти"
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-700 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
