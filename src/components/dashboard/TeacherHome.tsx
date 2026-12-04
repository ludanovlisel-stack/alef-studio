import Link from "next/link"
import {
  BookOpenText, CalendarDays, CheckCircle2, ClipboardCheck, ClipboardList, Eye, FileText, Inbox, Layers, Library,
  MessagesSquare, NotebookPen, Pencil, Play, PlusCircle, Puzzle, Sparkles, Star, UserRound, Users,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { LocalDateTime } from "@/components/calendar/LocalTime"
import { RouteVignette } from "@/components/brand/Illustrations"
import { Bar, Chip, Tile } from "./StudentHome"

export type TeacherGroup = "all" | "children" | "adults"

export interface TeacherHomeData {
  group: TeacherGroup
  studentsCount: number
  week: { done: number; goal: number }
  weekDays: Array<{ label: string; date: number; today: boolean; past: boolean; hasLesson: boolean }>
  toReview: number
  newInquiries: number
  nextEvent: { iso: string; studentName: string } | null
  current: {
    lessonId: string; title: string; titleHe: string | null; studentName: string
    durationMinutes: number | null; levelLabel: string
  } | null
  schedule: Array<{ id: string; studentName: string; iso: string; minutes: number }>
  recent: Array<{ id: string; lessonId: string; title: string; studentName: string; completed: boolean }>
}

const GROUPS = [
  { value: "all", label: "Все", href: "/teacher" },
  { value: "children", label: "Дети", href: "/teacher?group=children" },
  { value: "adults", label: "Взрослые 20+", href: "/teacher?group=adults" },
] as const

const MATERIALS = [
  { label: "Карточки слов", labelHe: "כרטיסיות מילים", href: "/teacher/flashcards", icon: Layers },
  { label: "Чтение", labelHe: "קריאה", href: "/teacher/lessons?q=чтение", icon: BookOpenText },
  { label: "Разговор", labelHe: "שיחה", href: "/teacher/lessons?q=разговор", icon: MessagesSquare },
  { label: "Грамматика", labelHe: "דקדוק", href: "/teacher/lessons?q=грамматика", icon: Puzzle },
  { label: "Мини-тесты", labelHe: "בחנים", href: "/teacher/diagnostics", icon: Star },
  { label: "Домашние задания", labelHe: "שיעורי בית", href: "/teacher/homework", icon: FileText },
]

const ghost = "inline-flex h-10 items-center gap-2 rounded-full border border-[rgba(246,230,204,0.3)] bg-[rgba(246,230,204,0.06)] px-4 text-sm font-medium text-lx-cream transition-colors hover:bg-[rgba(246,230,204,0.14)]"
const sand = "lx-btn-sand inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold"

/**
 * The teacher's home: today's lesson, what needs attention, the schedule and the tools, calm and dense.
 * Its columns follow the room it gets, not the screen: next to the students list it is much narrower.
 */
export function TeacherHome({ data }: { data: TeacherHomeData }) {
  const { current } = data
  const weekPct = Math.round((Math.min(data.week.done, data.week.goal) / data.week.goal) * 100)

  return (
    <div className="@container space-y-4 pb-2">
      <header className="flex flex-wrap items-end justify-between gap-4 px-1">
        <div>
          <h1 className="text-[40px] text-lx-text sm:text-[46px]">Пространство преподавателя</h1>
          <p className="mt-1 text-[15px] text-lx-muted">Уроки, ученики и материалы студии в одном месте</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <nav className="flex rounded-full border border-[rgba(246,230,204,0.18)] bg-[rgba(4,31,36,0.45)] p-1" aria-label="Группа учеников">
            {GROUPS.map((g) => (
              <Link
                key={g.value}
                href={g.href}
                aria-current={data.group === g.value ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 items-center rounded-full px-3.5 text-[13px] font-medium transition-colors",
                  data.group === g.value ? "lx-btn-sand" : "text-lx-cream hover:bg-[rgba(246,230,204,0.1)]",
                )}
              >
                {g.label}
              </Link>
            ))}
          </nav>
          <Link href="/teacher/students" className={ghost}><UserRound className="h-4 w-4 text-lx-sand" /> Доступ ученика</Link>
          <Link href="/teacher/materials" className={ghost} aria-label="Добавить материал"><PlusCircle className="h-4 w-4 text-lx-sand" /> Материал</Link>
        </div>
      </header>

      {/* Current lesson */}
      <section className="lx-glass lx-rim relative overflow-hidden p-0" aria-label="Текущий урок">
        <div className="absolute inset-y-0 end-0 hidden w-[44%] opacity-60 @2xl:block">
          <RouteVignette kind="arches" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(8,52,55,1),rgba(8,52,55,0.35)_45%,rgba(8,52,55,0.6))] rtl:bg-[linear-gradient(270deg,rgba(8,52,55,1),rgba(8,52,55,0.35)_45%,rgba(8,52,55,0.6))]" />
        </div>
        <div className="relative grid gap-5 p-6 @xl:p-7 @3xl:grid-cols-[minmax(0,1fr)_auto] @3xl:items-end">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold uppercase tracking-[0.18em] text-lx-sand">
              Текущий урок{current ? ` · ${current.studentName}` : ""}
            </p>
            {current ? (
              <>
                <h2 className="mt-2 max-w-[28ch] text-[34px] text-lx-text sm:text-[40px]">{current.title}</h2>
                {current.titleHe && <p className="hebrew-text mt-1 inline-block text-lx-cream/85" dir="rtl">{current.titleHe}</p>}
              </>
            ) : (
              <>
                <h2 className="mt-2 text-[34px] text-lx-text">Нет активных уроков</h2>
                <p className="mt-1 text-sm text-lx-muted">
                  {data.studentsCount > 0 ? "Назначьте урок одному из учеников." : "Добавьте учеников, чтобы начать."}
                </p>
              </>
            )}
            <div className="mt-4 flex flex-wrap gap-1.5">
              {current?.durationMinutes ? <Chip icon={BookOpenText}>{current.durationMinutes} мин</Chip> : null}
              {current ? <Chip icon={Star}>Уровень: {current.levelLabel}</Chip> : null}
              {data.nextEvent ? (
                <Chip icon={CalendarDays} href="/teacher/calendar">
                  {data.nextEvent.studentName}: <LocalDateTime iso={data.nextEvent.iso} withWeekday={false} />
                </Chip>
              ) : null}
            </div>
            <div className="mt-5 flex max-w-md items-center gap-3">
              <span className="shrink-0 text-xs font-medium text-lx-muted">Цель недели</span>
              <Bar value={weekPct} label="Цель недели" className="flex-1" />
              <span className="shrink-0 text-xs font-semibold tabular-nums text-lx-cream">
                {Math.min(data.week.done, data.week.goal)} из {data.week.goal}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {current ? (
              <>
                <Link href={`/teacher/lessons/${current.lessonId}/preview`} className={ghost}>
                  <Eye className="h-4 w-4 text-lx-sand" /> Глазами ученика
                </Link>
                <Link href={`/teacher/lessons/${current.lessonId}`} className={cn(ghost, "w-10 justify-center px-0")} aria-label="Редактировать урок" title="Редактировать урок">
                  <Pencil className="h-4 w-4" />
                </Link>
                <Link href={`/teacher/lessons/${current.lessonId}`} className={sand} data-paw="">
                  <Play className="h-4 w-4" /> Начать урок
                </Link>
              </>
            ) : (
              <Link href="/teacher/lessons/new" className={sand} data-paw="">
                <PlusCircle className="h-4 w-4" /> Создать урок
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* What needs attention */}
      <div className="grid grid-cols-1 gap-4 @md:grid-cols-2 @5xl:grid-cols-4">
        <Tile icon={Users} title="Ученики" href="/teacher/students">
          <span className="block">Активных: {data.studentsCount}</span>
          <span className="block text-lx-muted">{data.group === "all" ? "Все группы" : GROUPS.find((g) => g.value === data.group)?.label}</span>
        </Tile>
        <Tile icon={CalendarDays} title="Занятия" href="/teacher/calendar">
          {data.nextEvent ? (
            <>
              <span className="block">{data.nextEvent.studentName}</span>
              <span className="block text-lx-muted"><LocalDateTime iso={data.nextEvent.iso} /></span>
            </>
          ) : <span className="block">Пока не запланировано</span>}
        </Tile>
        <Tile icon={ClipboardCheck} title="Проверка" href="/teacher/homework" badge={data.toReview || undefined}>
          <span className="block">{data.toReview ? `Сдано на проверку: ${data.toReview}` : "Всё проверено"}</span>
        </Tile>
        <Tile icon={Inbox} title="Заявки" href="/teacher/inquiries" badge={data.newInquiries || undefined}>
          <span className="block">{data.newInquiries ? `Новых: ${data.newInquiries}` : "Новых нет"}</span>
        </Tile>
      </div>

      <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @6xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.9fr)]">
        {/* Schedule */}
        <section className="lx-glass lx-rim flex min-h-[320px] flex-col p-5" aria-labelledby="t-schedule">
          <PanelTitle id="t-schedule" icon={CalendarDays} title="Расписание" sub="Ближайшие занятия" href="/teacher/calendar" linkLabel="Календарь" />
          <ul className="mt-3 flex flex-1 flex-col gap-2">
            {data.schedule.length === 0 ? (
              <Empty text="Нет запланированных занятий" />
            ) : data.schedule.map((e) => (
              <li key={e.id} className="flex items-center gap-3 rounded-[16px] border border-[rgba(246,230,204,0.1)] bg-[rgba(4,31,36,0.35)] px-3 py-2.5">
                <Initial name={e.studentName} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-lx-text">{e.studentName}</p>
                  <p className="text-xs text-lx-muted"><LocalDateTime iso={e.iso} withWeekday={false} /></p>
                </div>
                <span className="text-xs font-medium tabular-nums text-lx-muted">{e.minutes} мин</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Recent lessons */}
        <section className="lx-glass lx-rim flex min-h-[320px] flex-col p-5" aria-labelledby="t-recent">
          <PanelTitle id="t-recent" icon={BookOpenText} title="Уроки учеников" sub="Последние назначения" href="/teacher/lessons" linkLabel="Все уроки" />
          <ul className="mt-3 flex flex-1 flex-col gap-2">
            {data.recent.length === 0 ? (
              <Empty text="Уроки ещё не назначены" />
            ) : data.recent.map((a) => (
              <li key={a.id}>
                <Link href={`/teacher/lessons/${a.lessonId}`} className="flex items-center gap-3 rounded-[16px] border border-[rgba(246,230,204,0.1)] bg-[rgba(4,31,36,0.35)] px-3 py-2.5 transition-colors hover:bg-[rgba(246,230,204,0.08)]">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[rgba(246,230,204,0.25)] text-lx-sand">
                    {a.completed ? <CheckCircle2 className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-lx-text">{a.title}</p>
                    <p className="text-xs text-lx-muted">{a.studentName}</p>
                  </div>
                  <span className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-semibold",
                    a.completed ? "bg-[rgba(131,198,190,0.18)] text-lx-glow" : "bg-[rgba(223,189,145,0.18)] text-lx-sand",
                  )}>
                    {a.completed ? "Пройден" : "Новый"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Chip icon={ClipboardList} href="/teacher/lessons">Отчёт после урока</Chip>
            <Chip icon={NotebookPen} href="/teacher/notes">Заметки к уроку</Chip>
            <Chip icon={Sparkles} href="/teacher/ai">AI-ассистент</Chip>
          </div>
        </section>

        {/* Week and materials */}
        <section className="lx-glass lx-rim flex min-h-[320px] flex-col p-5 @2xl:col-span-2 @6xl:col-span-1" aria-labelledby="t-materials">
          <PanelTitle id="t-materials" icon={Library} title="Неделя" sub="Неделя начинается с воскресенья" href="/teacher/materials" linkLabel="Библиотека" />
          <div className="mt-3 flex justify-between rounded-[18px] border border-[rgba(246,230,204,0.1)] bg-[rgba(4,31,36,0.35)] px-3 py-3">
            {data.weekDays.map((d) => (
              <Link key={d.label} href="/teacher/calendar" className="flex flex-col items-center gap-1.5" aria-label={`${d.label}, ${d.date}${d.hasLesson ? ", есть занятие" : ""}`}>
                <span className="text-[11px] text-lx-muted">{d.label}</span>
                <span className={cn(
                  "relative flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                  d.today ? "lx-btn-sand" : d.past ? "text-lx-muted/60" : "border border-[rgba(246,230,204,0.2)] text-lx-cream",
                )}>
                  {d.date}
                  {d.hasLesson && <span className="absolute -bottom-1.5 h-1.5 w-1.5 rounded-full bg-lx-glow shadow-[0_0_6px_#83c6be]" />}
                </span>
              </Link>
            ))}
          </div>
          <ul className="mt-3 grid flex-1 grid-cols-2 gap-2">
            {MATERIALS.map((m) => (
              <li key={m.label}>
                <Link href={m.href} className="flex h-full items-center gap-2.5 rounded-[16px] border border-[rgba(246,230,204,0.1)] bg-[rgba(4,31,36,0.35)] px-3 py-2.5 transition-colors hover:bg-[rgba(246,230,204,0.08)]">
                  <m.icon className="h-5 w-5 shrink-0 text-lx-sand" strokeWidth={1.5} />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium leading-tight text-lx-text">{m.label}</span>
                    <span className="block truncate font-hebrew text-[12px] text-lx-muted" dir="rtl">{m.labelHe}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}

function PanelTitle({ id, icon: Icon, title, sub, href, linkLabel }: { id: string; icon: typeof Star; title: string; sub: string; href: string; linkLabel: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 id={id} className="flex items-center gap-2 text-[24px] text-lx-text">
          <Icon className="h-5 w-5 text-lx-sand" strokeWidth={1.5} /> {title}
        </h2>
        <p className="mt-0.5 text-xs text-lx-muted">{sub}</p>
      </div>
      <Link href={href} className="shrink-0 rounded-full border border-[rgba(246,230,204,0.25)] px-3 py-1.5 text-xs font-medium text-lx-cream hover:bg-[rgba(246,230,204,0.1)]">
        {linkLabel}
      </Link>
    </div>
  )
}

function Initial({ name }: { name: string }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#2d6f6c,#10494b)] text-xs font-semibold text-lx-cream ring-1 ring-[rgba(246,230,204,0.25)]">
      {name.trim()[0]?.toUpperCase()}
    </span>
  )
}

function Empty({ text }: { text: string }) {
  return <li className="flex flex-1 items-center justify-center rounded-[16px] border border-dashed border-[rgba(246,230,204,0.18)] p-6 text-sm text-lx-muted">{text}</li>
}
