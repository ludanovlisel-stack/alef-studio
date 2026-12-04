"use client"

import Link from "next/link"
import { useState } from "react"
import {
  BookOpenText, CalendarDays, CheckCircle2, ClipboardList, Eye, FileText, Layers, Library, MessagesSquare,
  MoreHorizontal, NotebookPen, Pencil, Play, PlusCircle, Puzzle, Sparkles, Star, UserRound,
} from "lucide-react"
import { EmptyState, IconButton, LessonItem, PanelHeader, SegmentedControl } from "@/components/ds"
import { cn } from "@/lib/utils"

export interface TeacherCurrentLesson {
  lessonId: string
  title: string
  titleHe: string | null
  studentName: string
  durationMinutes: number | null
  levelLabel: string
}

export function TeacherHero({
  current, studentsCount, group, week, nextEvent,
}: {
  current: TeacherCurrentLesson | null
  studentsCount: number
  group: "all" | "children" | "adults"
  week: { done: number; goal: number }
  nextEvent: string | null
}) {
  const weekPct = Math.round((Math.min(week.done, week.goal) / week.goal) * 100)
  const groups = [
    { value: "all", label: "Все", href: "/teacher" },
    { value: "children", label: "Дети", href: "/teacher?group=children" },
    { value: "adults", label: "Взрослые 20+", href: "/teacher?group=adults" },
  ] as const

  return (
    <section
      className="relative flex min-h-[320px] flex-col overflow-hidden rounded-[24px] p-5 sm:p-7"
      style={{ background: "linear-gradient(135deg, var(--ds-mint) 0%, var(--ds-course) 55%, var(--ds-nested) 100%)" }}
      aria-label="Текущий урок"
    >
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <span className="absolute -end-4 -top-12 select-none font-hebrew text-[230px] leading-none text-white/30">ש</span>
        <span className="absolute -bottom-16 -start-10 h-56 w-56 rounded-full bg-white/20 blur-2xl" />
      </div>

      <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Группа учеников">
          {groups.map((g) => (
            <Link
              key={g.value}
              href={g.href}
              aria-current={group === g.value ? "page" : undefined}
              className={cn(
                "ds-press inline-flex h-8 items-center rounded-full px-3.5 text-[13px] font-medium",
                group === g.value ? "bg-ink text-white" : "bg-white/55 text-ink hover:bg-white/80",
              )}
            >
              {g.label}
            </Link>
          ))}
        </div>
        <div className="flex gap-2">
          <Link href="/teacher/students" className="ds-press inline-flex h-10 items-center gap-1.5 rounded-full bg-white/70 px-4 text-sm font-medium text-ink hover:bg-white">
            <UserRound className="h-4 w-4" /> Доступ ученика
          </Link>
          <IconButton label="Добавить материал" icon={PlusCircle} href="/teacher/materials" className="bg-white/70" />
        </div>
      </div>

      <div className="relative z-10 mt-5">
        <p className="text-sm text-ink-2">
          Текущий урок{current ? ` · ${current.studentName}` : ""}
        </p>
        {current ? (
          <>
            <h2 className="mt-1 max-w-[30ch] text-[30px] font-normal leading-[1.1] tracking-[-0.04em] text-ink sm:text-[34px]">{current.title}</h2>
            {current.titleHe && <p className="hebrew-text mt-0.5 inline-block text-ink-2" dir="rtl">{current.titleHe}</p>}
          </>
        ) : (
          <>
            <h2 className="mt-1 text-[30px] font-normal leading-[1.1] tracking-[-0.04em] text-ink">Нет активных уроков</h2>
            <p className="mt-1 text-sm text-ink-2">
              {studentsCount > 0 ? "Назначьте урок одному из учеников." : "Добавьте учеников, чтобы начать."}
            </p>
          </>
        )}
      </div>

      <div className="relative z-10 mt-4 flex flex-wrap gap-1.5">
        {current?.durationMinutes ? <Chip icon={BookOpenText} label={`${current.durationMinutes} мин`} /> : null}
        {current ? <Chip icon={Star} label={`Уровень: ${current.levelLabel}`} /> : null}
        {nextEvent ? <Chip icon={CalendarDays} label={`Ближайшее занятие ${nextEvent}`} /> : null}
      </div>

      <div className="relative z-10 mt-auto flex flex-wrap items-center gap-3 pt-6">
        <div className="flex min-w-[180px] flex-1 items-center gap-3">
          <span className="text-xs font-medium text-ink-2">Цель недели</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/50" role="progressbar" aria-valuenow={weekPct} aria-valuemin={0} aria-valuemax={100} aria-label="Цель недели">
            <div className="h-full rounded-full bg-ink" style={{ width: `${Math.max(3, weekPct)}%` }} />
          </div>
          <span className="text-xs font-medium tabular-nums text-ink-2">{Math.min(week.done, week.goal)} из {week.goal}</span>
        </div>
        {current ? (
          <>
            <Link href={`/teacher/lessons/${current.lessonId}/preview`} className="ds-press inline-flex h-10 items-center gap-2 rounded-full bg-white/70 px-4 text-sm font-medium text-ink hover:bg-white">
              <Eye className="h-4 w-4" /> Глазами ученика
            </Link>
            <IconButton label="Редактировать урок" icon={Pencil} href={`/teacher/lessons/${current.lessonId}`} className="bg-white/70" />
            <Link href={`/teacher/lessons/${current.lessonId}`} className="ds-press inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-white hover:bg-ink-hover">
              <Play className="h-4 w-4" /> Начать урок
            </Link>
          </>
        ) : (
          <Link href="/teacher/lessons/new" className="ds-press inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-white hover:bg-ink-hover">
            <PlusCircle className="h-4 w-4" /> Создать урок
          </Link>
        )}
      </div>
    </section>
  )
}

function Chip({ icon: Icon, label }: { icon: typeof Star; label: string }) {
  return (
    <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/55 px-3 text-xs font-medium text-ink">
      <Icon className="h-3.5 w-3.5" strokeWidth={1.75} /> {label}
    </span>
  )
}

/* ---------- Bottom left: schedule & recent lessons ---------- */

export interface ScheduleItem { id: string; studentName: string; when: string; minutes: number }
export interface RecentAssignment { id: string; lessonId: string; title: string; studentName: string; completed: boolean }

export function ActivityPanel({ schedule, recent }: { schedule: ScheduleItem[]; recent: RecentAssignment[] }) {
  const [tab, setTab] = useState<"schedule" | "recent">("schedule")
  return (
    <section className="flex min-h-[300px] flex-col rounded-[24px] bg-surface p-5" aria-label="Расписание и уроки учеников">
      <PanelHeader
        title={tab === "schedule" ? "Расписание" : "Уроки учеников"}
        subtitle={tab === "schedule" ? "Ближайшие занятия" : "Последние назначения"}
        action={<IconButton label={tab === "schedule" ? "Весь календарь" : "Все уроки"} icon={MoreHorizontal} href={tab === "schedule" ? "/teacher/calendar" : "/teacher/lessons"} tone="ghost" className="border border-line" />}
      />
      <div className="mt-3">
        <SegmentedControl
          tone="neutral"
          value={tab}
          onChange={setTab}
          options={[{ value: "schedule", label: "Расписание" }, { value: "recent", label: "Уроки учеников" }]}
        />
      </div>

      <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto scrollbar-thin pe-1">
        {tab === "schedule" && (schedule.length === 0 ? (
          <EmptyState icon={CalendarDays} title="Нет запланированных занятий" />
        ) : schedule.map((e) => (
          <div key={e.id} className="flex items-center gap-3 rounded-[18px] bg-neutral-soft px-3 py-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-course text-xs font-semibold">
              {e.studentName.trim()[0]?.toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ink">{e.studentName}</p>
              <p className="text-xs text-ink-2">{e.when}</p>
            </div>
            <span className="text-xs font-medium tabular-nums text-ink-2">{e.minutes} мин</span>
          </div>
        )))}

        {tab === "recent" && (recent.length === 0 ? (
          <EmptyState icon={BookOpenText} title="Уроки ещё не назначены" />
        ) : recent.map((a) => (
          <Link key={a.id} href={`/teacher/lessons/${a.lessonId}`} className="ds-press flex items-center gap-3 rounded-[18px] bg-neutral-soft px-3 py-2.5 hover:bg-line/60">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-ink">
              {a.completed ? <CheckCircle2 className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ink">{a.title}</p>
              <p className="text-xs text-ink-2">{a.studentName}</p>
            </div>
            <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-medium", a.completed ? "bg-mint text-ink" : "bg-powder text-ink")}>
              {a.completed ? "Пройден" : "Новый"}
            </span>
          </Link>
        )))}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <Link href="/teacher/lessons" className="ds-press inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-xs font-medium text-ink hover:bg-neutral-soft">
          <ClipboardList className="h-3.5 w-3.5" /> Отчёт после урока
        </Link>
        <Link href="/teacher/notes" className="ds-press inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-xs font-medium text-ink hover:bg-neutral-soft">
          <NotebookPen className="h-3.5 w-3.5" /> Заметки к уроку
        </Link>
        <Link href="/teacher/ai" className="ds-press inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-xs font-medium text-ink hover:bg-neutral-soft">
          <Sparkles className="h-3.5 w-3.5" /> AI-ассистент
        </Link>
      </div>
    </section>
  )
}

/* ---------- Bottom right: materials & week ---------- */

const MATERIALS = [
  { label: "Карточки слов", labelHe: "כרטיסיות מילים", href: "/teacher/flashcards", icon: Layers },
  { label: "Чтение", labelHe: "קריאה", href: "/teacher/lessons?q=чтение", icon: BookOpenText },
  { label: "Разговор", labelHe: "שיחה", href: "/teacher/lessons?q=разговор", icon: MessagesSquare },
  { label: "Грамматика", labelHe: "דקדוק", href: "/teacher/lessons?q=грамматика", icon: Puzzle },
  { label: "Мини-тесты", labelHe: "בחנים", href: "/teacher/diagnostics", icon: Star },
  { label: "Домашние задания", labelHe: "שיעורי בית", href: "/teacher/homework", icon: FileText },
]

export function MaterialsPanel({ weekDays }: { weekDays: Array<{ label: string; date: number; today: boolean; past: boolean }> }) {
  const [tab, setTab] = useState<"materials" | "week">("materials")
  return (
    <section className="flex min-h-[300px] flex-col rounded-[24px] bg-panel-lilac p-4 sm:p-5" aria-label="Материалы для занятий">
      <PanelHeader
        title="Материалы"
        subtitle="Для занятий и практики"
        action={<IconButton label="Библиотека" icon={Library} href="/teacher/materials" />}
      />
      <div className="mt-3">
        <SegmentedControl value={tab} onChange={setTab} options={[{ value: "materials", label: "Материалы" }, { value: "week", label: "Неделя" }]} />
      </div>
      <div className="mt-3 flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto scrollbar-thin pe-0.5">
        {tab === "materials" && MATERIALS.map((m) => (
          <LessonItem
            key={m.label}
            title={m.label}
            subtitle={m.labelHe}
            href={m.href}
            icon={m.icon}
          />
        ))}
        {tab === "week" && (
          <div className="rounded-[20px] bg-nested p-4">
            <div className="flex justify-between">
              {weekDays.map((d) => (
                <div key={d.label} className="flex flex-col items-center gap-1.5">
                  <span className="text-[11px] text-ink-2">{d.label}</span>
                  <span className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-full text-xs font-medium",
                    d.today ? "bg-ink text-white" : d.past ? "text-ink-3" : "bg-white/60 text-ink",
                  )}>
                    {d.date}
                  </span>
                </div>
              ))}
            </div>
            <Link href="/teacher/calendar" className="ds-press mt-4 flex h-10 items-center justify-center gap-2 rounded-full bg-white text-sm font-medium text-ink hover:bg-white/80">
              <CalendarDays className="h-4 w-4" /> Открыть календарь
            </Link>
          </div>
        )}
      </div>
    </section>
  )
}
