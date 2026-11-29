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
  Home, Target, BookMarked, TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";

type Locale = "ru" | "he";

interface NavItem {
  href: string;
  label: string;
  labelHe: string;
  icon: React.ElementType;
  badge?: string;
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
}

const teacherGroups: NavGroup[] = [
  {
    label: "МОЙ КАБИНЕТ",
    labelHe: "הלוח שלי",
    items: [
      { href: "/teacher",           label: "Обзор",          labelHe: "סקירה",           icon: LayoutDashboard },
      { href: "/teacher/lessons",   label: "Мои уроки",      labelHe: "השיעורים שלי",    icon: BookOpen },
      { href: "/teacher/students",  label: "Ученики",         labelHe: "תלמידים",         icon: Users },
      { href: "/teacher/analytics", label: "Прогресс",        labelHe: "התקדמות",         icon: TrendingUp },
      { href: "/teacher/courses",   label: "План ученика",    labelHe: "תוכנית תלמיד",    icon: GraduationCap },
    ],
  },
  {
    label: "ПРАКТИКА",
    labelHe: "תרגול",
    items: [
      { href: "/teacher/materials",  label: "Библиотека",          labelHe: "ספרייה",         icon: Library },
      { href: "/teacher/flashcards", label: "Мои материалы",        labelHe: "החומרים שלי",   icon: FileText },
      { href: "/teacher/ai",         label: "Подготовка уроков",    labelHe: "הכנת שיעורים",  icon: Sparkles },
    ],
  },
];

const studentGroups: NavGroup[] = [
  {
    label: "МОЙ КАБИНЕТ",
    labelHe: "הלוח שלי",
    items: [
      { href: "/student",           label: "Обзор",              labelHe: "סקירה",            icon: Home },
      { href: "/student/lessons",   label: "Мои уроки",          labelHe: "השיעורים שלי",     icon: BookOpen },
      { href: "/student/progress",  label: "Прогресс",           labelHe: "ההתקדמות שלי",     icon: BarChart2 },
      { href: "/student/program",   label: "Моя программа",      labelHe: "התוכנית שלי",      icon: Target },
    ],
  },
  {
    label: "ПРАКТИКА",
    labelHe: "תרגול",
    items: [
      { href: "/student/materials",  label: "Материалы",          labelHe: "חומרי לימוד",    icon: BookMarked },
      { href: "/student/flashcards", label: "Личный словарь",     labelHe: "אוצר מילים",     icon: CreditCard },
      { href: "/student/homework",   label: "Домашние задания",   labelHe: "שיעורי בית",     icon: ClipboardList },
      { href: "/student/notes",      label: "Мои заметки",        labelHe: "ההערות שלי",     icon: FileText },
    ],
  },
];

export function Sidebar({ role, studentName, teacherName }: SidebarProps) {
  const pathname = usePathname();
  const groups = role === "teacher" ? teacherGroups : studentGroups;
  const displayName = role === "teacher" ? teacherName : studentName;

  const [locale, setLocale] = useState<Locale>("ru");

  useEffect(() => {
    const saved = localStorage.getItem("lang") as Locale | null;
    if (saved === "ru" || saved === "he") setLocale(saved);
  }, []);

  function switchLocale(next: Locale) {
    setLocale(next);
    localStorage.setItem("lang", next);
  }

  function isActive(href: string) {
    if (href === "/teacher" || href === "/student") return pathname === href;
    return pathname.startsWith(href);
  }

  const isHe = locale === "he";

  return (
    <div
      className={cn(
        "flex flex-col h-full bg-card border-r w-[var(--sidebar-width)] shrink-0",
        isHe && "font-hebrew"
      )}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b">
        <div className="w-9 h-9 rounded-xl bg-foreground flex items-center justify-center shrink-0">
          <span className="text-background font-bold text-lg">א</span>
        </div>
        <div>
          <div className="font-bold text-sm leading-tight">
            {isHe ? "אלף." : "Алеф."}
          </div>
          <div className="text-xs text-muted-foreground leading-tight">
            {isHe ? "סטודיו לעברית" : "студия иврита"}
          </div>
        </div>
      </div>

      {/* Nav groups */}
      <nav
        className={cn("flex-1 px-3 py-4 overflow-y-auto scrollbar-thin space-y-5", isHe && "direction-rtl")}
        dir={isHe ? "rtl" : "ltr"}
      >
        {groups.map((group) => (
          <div key={group.label}>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/70 px-3 mb-1.5">
              {isHe ? group.labelHe : group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn("sidebar-link", isActive(item.href) && "active")}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{isHe ? item.labelHe : item.label}</span>
                  {item.badge && (
                    <span className="ml-auto text-xs bg-primary/10 text-primary rounded-full px-2 py-0.5">
                      {item.badge}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom */}
      <div className="px-3 py-4 border-t space-y-2">
        {/* Language toggle */}
        <div className="flex items-center gap-1 p-1 bg-muted rounded-lg">
          <button
            onClick={() => switchLocale("ru")}
            className={cn(
              "flex-1 text-xs font-semibold py-1.5 rounded-md transition-all",
              locale === "ru"
                ? "bg-background shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground"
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
                ? "bg-background shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            עב
          </button>
        </div>

        {role === "teacher" && (
          <Link href="/" className="sidebar-link">
            <Globe className="h-4 w-4 shrink-0" />
            <span className="truncate">{isHe ? "אתר הסטודיו" : "Сайт студии"}</span>
          </Link>
        )}
        <Link
          href={role === "teacher" ? "/teacher/settings" : "/student/settings"}
          className="sidebar-link"
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span className="truncate">{isHe ? "הגדרות" : "Настройки"}</span>
        </Link>

        {/* User */}
        <div className="flex items-center gap-3 px-3 py-2 mt-1 rounded-lg bg-muted/50">
          <div className="h-8 w-8 rounded-full bg-amber-100 flex items-center justify-center shrink-0 text-lg select-none">
            🦊
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{displayName ?? (isHe ? "משתמש" : "Пользователь")}</p>
            <p className="text-xs text-muted-foreground">
              {role === "teacher" ? (isHe ? "מורה" : "Преподаватель") : (isHe ? "תלמיד" : "Ученик")}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => signOut({ callbackUrl: "/login" })}
            title={isHe ? "התנתק" : "Выйти"}
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
