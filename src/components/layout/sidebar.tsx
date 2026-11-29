"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Users, BookOpen, Library, Calendar,
  ClipboardList, CreditCard, FileText, BarChart2,
  Sparkles, Settings, LogOut, Globe, ChevronLeft,
  Home, GraduationCap, Target, BookMarked, Activity,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  badge?: string;
}

interface SidebarProps {
  role: "teacher" | "student";
  studentName?: string;
  teacherName?: string;
}

const teacherNav: NavItem[] = [
  { href: "/teacher", label: "Панель управления", icon: LayoutDashboard },
  { href: "/teacher/students", label: "Ученики", icon: Users },
  { href: "/teacher/lessons", label: "Уроки", icon: BookOpen },
  { href: "/teacher/courses", label: "Курсы", icon: GraduationCap },
  { href: "/teacher/materials", label: "Материалы", icon: Library },
  { href: "/teacher/homework", label: "Домашние задания", icon: ClipboardList },
  { href: "/teacher/flashcards", label: "Карточки", icon: CreditCard },
  { href: "/teacher/calendar", label: "Календарь", icon: Calendar },
  { href: "/teacher/notes", label: "Заметки", icon: FileText },
  { href: "/teacher/analytics", label: "Аналитика", icon: BarChart2 },
  { href: "/teacher/diagnostics", label: "Диагностика", icon: Activity },
  { href: "/teacher/ai", label: "ИИ-помощник", icon: Sparkles },
];

const studentNav: NavItem[] = [
  { href: "/student", label: "Мой кабинет", icon: Home },
  { href: "/student/courses", label: "Курсы", icon: GraduationCap },
  { href: "/student/lessons", label: "Мои уроки", icon: BookOpen },
  { href: "/student/program", label: "Моя программа", icon: Target },
  { href: "/student/homework", label: "Домашние задания", icon: ClipboardList },
  { href: "/student/flashcards", label: "Личный словарь", icon: CreditCard },
  { href: "/student/calendar", label: "Календарь", icon: Calendar },
  { href: "/student/materials", label: "Учебные материалы", icon: BookMarked },
  { href: "/student/progress", label: "Мой прогресс", icon: BarChart2 },
  { href: "/student/notes", label: "Мои заметки", icon: FileText },
];

export function Sidebar({ role, studentName, teacherName }: SidebarProps) {
  const pathname = usePathname();
  const navItems = role === "teacher" ? teacherNav : studentNav;
  const displayName = role === "teacher" ? teacherName : studentName;

  function isActive(href: string) {
    if (href === "/teacher" || href === "/student") {
      return pathname === href;
    }
    return pathname.startsWith(href);
  }

  return (
    <div className="flex flex-col h-full bg-white dark:bg-gray-900 border-r w-[var(--sidebar-width)]">
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b">
        <span className="text-3xl font-bold text-violet-600">א</span>
        <div>
          <div className="font-bold text-sm leading-tight">Алеф</div>
          <div className="text-xs text-muted-foreground leading-tight">Студия иврита</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto scrollbar-thin">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "sidebar-link",
              isActive(item.href) && "active"
            )}
          >
            <item.icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.label}</span>
            {item.badge && (
              <span className="ml-auto text-xs bg-violet-100 text-violet-700 rounded-full px-2 py-0.5">
                {item.badge}
              </span>
            )}
          </Link>
        ))}
      </nav>

      {/* Bottom */}
      <div className="px-3 py-4 border-t space-y-1">
        {role === "teacher" && (
          <Link href="/" className="sidebar-link">
            <Globe className="h-4 w-4 shrink-0" />
            <span className="truncate">Сайт студии</span>
          </Link>
        )}
        <Link href={role === "teacher" ? "/teacher/settings" : "/student/settings"} className="sidebar-link">
          <Settings className="h-4 w-4 shrink-0" />
          <span className="truncate">Настройки</span>
        </Link>

        {/* User */}
        <div className="flex items-center gap-3 px-3 py-2 mt-2 rounded-lg bg-muted/50">
          <div className="h-8 w-8 rounded-full bg-violet-100 dark:bg-violet-900 flex items-center justify-center shrink-0">
            <span className="text-sm font-semibold text-violet-700 dark:text-violet-300">
              {displayName?.charAt(0)?.toUpperCase() ?? "?"}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{displayName ?? "Пользователь"}</p>
            <p className="text-xs text-muted-foreground">
              {role === "teacher" ? "Преподаватель" : "Ученик"}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => signOut({ callbackUrl: "/login" })}
            title="Выйти"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
