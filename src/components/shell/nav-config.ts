import {
  LayoutGrid, Users, BookOpen, Library, ClipboardList, BarChart3, Sparkles, Settings,
  Home, Target, Layers, TrendingUp, NotebookPen, FlaskConical, GraduationCap,
  FileText, CalendarDays, RefreshCw, BookMarked, Bell, Dumbbell, Baby, Award, MessagesSquare, Inbox, School,
} from "lucide-react"

export type Role = "teacher" | "student"

export interface NavItem {
  href: string
  label: string
  labelHe: string
  icon: React.ElementType
  /** A short label for the phone's bottom bar, where the full one does not fit */
  short?: { ru: string; he: string }
}

// Primary items live on the rail; secondary ones open from the "more" menu so every page stays reachable
export const NAV: Record<Role, { primary: NavItem[]; secondary: NavItem[]; settings: NavItem; notifications?: NavItem }> = {
  teacher: {
    primary: [
      { href: "/teacher", label: "Рабочее пространство", labelHe: "סביבת עבודה", icon: LayoutGrid, short: { ru: "Главная", he: "ראשי" } },
      { href: "/teacher/students", label: "Ученики", labelHe: "תלמידים", icon: Users },
      { href: "/teacher/lessons", label: "Уроки", labelHe: "שיעורים", icon: BookOpen },
      { href: "/teacher/messages", label: "Сообщения", labelHe: "הודעות", icon: MessagesSquare },
      { href: "/teacher/materials", label: "Библиотека", labelHe: "ספרייה", icon: Library },
      { href: "/teacher/homework", label: "Домашние задания", labelHe: "שיעורי בית", icon: ClipboardList },
      { href: "/teacher/ai", label: "AI-ассистент", labelHe: "עוזר AI", icon: Sparkles },
    ],
    secondary: [
      { href: "/teacher/inquiries", label: "Заявки на пробный урок", labelHe: "פניות לשיעור ניסיון", icon: Inbox },
      { href: "/teacher/analytics", label: "Аналитика", labelHe: "ניתוח", icon: BarChart3 },
      { href: "/teacher/course-list", label: "Курсы", labelHe: "קורסים", icon: Library },
      { href: "/teacher/courses", label: "Программы учеников", labelHe: "תוכניות", icon: GraduationCap },
      { href: "/teacher/practice", label: "Практика учеников", labelHe: "תרגול", icon: Dumbbell },
      { href: "/teacher/kids", label: "Детские уроки", labelHe: "שיעורים לילדים", icon: Baby },
      { href: "/teacher/yael", label: "Экзамен YAEL", labelHe: "יע\"ל", icon: Award },
      { href: "/teacher/diagnostics", label: "Диагностика", labelHe: "אבחון", icon: FlaskConical },
      { href: "/teacher/flashcards", label: "Мои материалы", labelHe: "החומרים שלי", icon: FileText },
      { href: "/teacher/calendar", label: "Календарь", labelHe: "לוח שנה", icon: CalendarDays },
      { href: "/teacher/review", label: "Повторение", labelHe: "חזרה", icon: RefreshCw },
      { href: "/teacher/notes", label: "Заметки", labelHe: "הערות", icon: NotebookPen },
    ],
    settings: { href: "/teacher/settings", label: "Настройки", labelHe: "הגדרות", icon: Settings },
    notifications: { href: "/teacher/settings/notifications", label: "Уведомления", labelHe: "התראות", icon: Bell },
  },
  student: {
    primary: [
      { href: "/student", label: "Главная", labelHe: "ראשי", icon: Home },
      { href: "/student/program", label: "Программа обучения", labelHe: "תוכנית לימוד", icon: Target, short: { ru: "Программа", he: "תוכנית" } },
      { href: "/student/lessons", label: "Уроки", labelHe: "שיעורים", icon: BookOpen },
      { href: "/student/practice", label: "Практика", labelHe: "תרגול", icon: Dumbbell },
      { href: "/student/flashcards", label: "Карточки", labelHe: "כרטיסיות", icon: Layers },
      { href: "/student/homework", label: "Домашние задания", labelHe: "שיעורי בית", icon: ClipboardList },
      { href: "/student/progress", label: "Прогресс", labelHe: "התקדמות", icon: TrendingUp },
      { href: "/student/messages", label: "Сообщения", labelHe: "הודעות", icon: MessagesSquare },
    ],
    secondary: [
      { href: "/student/notes", label: "Заметки", labelHe: "הערות", icon: NotebookPen },
      { href: "/student/materials", label: "Материалы", labelHe: "חומרי לימוד", icon: BookMarked },
      { href: "/student/calendar", label: "Календарь", labelHe: "לוח שנה", icon: CalendarDays },
    ],
    settings: { href: "/student/settings", label: "Настройки", labelHe: "הגדרות", icon: Settings },
  },
}

/** The navigation of a role, plus the YAEL practice exams and the school curriculum lessons for the students who have them */
export function navFor(role: Role, opts: { yaelPrep?: boolean; school?: boolean } = {}) {
  const nav = NAV[role]
  if (role !== "student" || (!opts.yaelPrep && !opts.school)) return nav
  const extra: NavItem[] = []
  if (opts.school) extra.push({ href: "/student/school", label: "Школа и багрут", labelHe: "בית ספר ובגרות", icon: School })
  if (opts.yaelPrep) extra.push({ href: "/student/yael", label: "Экзамен YAEL", labelHe: "יע\"ל", icon: Award })
  return { ...nav, primary: [...nav.primary, ...extra] }
}

/** The menu item that gets the badge with unread messages */
export const isMessagesItem = (href: string) => href.endsWith("/messages")

export function isActivePath(pathname: string, href: string) {
  if (href === "/teacher" || href === "/student") return pathname === href
  return pathname === href || pathname.startsWith(href + "/")
}
