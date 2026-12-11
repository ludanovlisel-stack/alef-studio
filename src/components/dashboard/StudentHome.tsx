import Link from "next/link"
import {
  ArrowRight, BarChart3, Bell, BookOpen, CalendarDays, CheckCircle2, ClipboardCheck, Info, Layers, Lock, Map as MapIcon, RotateCcw,
  Sparkles, Star, Target,
} from "lucide-react"
import { cn, getLevelLabel } from "@/lib/utils"
import { LocalDateTime } from "@/components/calendar/LocalTime"
import { FoxCompanion } from "@/components/brand/FoxCompanion"
import { EmberSlot } from "@/components/ember/EmberSlot"
import { Lantern, RouteVignette } from "@/components/brand/Illustrations"
import {
  FeedbackPanel, PlaylistPanel,
  type FeedbackItem, type NoteItem, type PlaylistHomework, type PlaylistLesson, type TeacherContact,
} from "./StudentBento"
import { LessonTicket, type TicketEvent } from "./LessonTicket"
import { RateLesson } from "./RateLesson"

export interface StudentHomeData {
  firstName: string
  level: string
  levels: Array<{ code: string; state: "done" | "current" | "ahead" }>
  goalsText: string | null
  courseTitle: string | null
  courseSlug: string | null
  current: {
    lessonId: string; title: string; description: string | null; durationMinutes: number
    exercises: number; flashcards: number; status: string; index: number; total: number
    prevId: string | null; nextId: string | null
  } | null
  /** All open lessons are passed and the next one of the programme opens on the day of a class */
  nextLocked: { lessonId: string; title: string; durationMinutes: number; index: number; opensIso: string | null } | null
  completedLessons: number
  totalLessons: number
  /** Passed lessons of the programme out of all of them, 0–100 (100 only when every one is passed) */
  programPercent: number
  /** Every lesson of the programme is passed */
  programDone: boolean
  nextEvent: TicketEvent | null
  /** The latest lesson of the past week the student has not rated yet */
  rateLesson: { eventId: string; title: string; iso: string } | null
  /** Telegram is not connected: lesson reminders would reach nobody */
  askTelegram: boolean
  homeworkOpen: number
  homeworkNextDue: string | null
  homeworkDone: number
  cardsTotal: number
  cardsDue: number
  upcoming: Array<{ lessonId: string; title: string; done: boolean; open: boolean }>
  feedback: FeedbackItem[]
  notes: NoteItem[]
  teacher: TeacherContact | null
  studentInitial: string
  playlist: PlaylistLesson[]
  currentAssignmentId: string | null
  homework: PlaylistHomework[]
}

/** «суббота, 14 декабря, 18:00» — the class time in Israel, where the teacher works */
const classDate = (iso: string) =>
  new Date(iso).toLocaleString("ru-RU", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" })

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)

export function StudentHome({ data }: { data: StudentHomeData }) {
  // One figure for the whole cabinet: passed lessons out of the lessons in the programme now
  const progress = data.programPercent
  const lessonPct = data.programPercent
  const passed = data.current?.status === "COMPLETED"
  const locked = data.nextLocked

  const milestones = [
    { label: "Диагностика пройдена", done: true, icon: Target },
    { label: "Первый урок пройден", done: data.completedLessons >= 1, icon: BookOpen },
    { label: "Пять уроков пройдено", done: data.completedLessons >= 5, icon: Star },
    { label: "Первое задание сдано", done: data.homeworkDone >= 1, icon: ClipboardCheck },
    { label: "20 слов в карточках", done: data.cardsTotal >= 20, icon: Layers },
  ]
  const earned = milestones.filter((m) => m.done).length

  return (
    <div className="relative pb-6">
      <header className="mb-5 mt-1 px-1">
        <h1 className="text-[44px] leading-none text-lx-text sm:text-[52px]">Кабинет ученика</h1>
        <p className="mt-2 text-lead text-lx-cream/90">Добро пожаловать, {data.firstName}!</p>
      </header>

      {/* Current course and level */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
        <section className="lx-glass lx-rim relative overflow-hidden p-5 sm:p-6" aria-label="Текущий урок">
          <div className="flex flex-wrap items-center gap-5">
            <div className="relative hidden h-[120px] w-[150px] shrink-0 overflow-hidden rounded-2xl sm:block">
              <RouteVignette kind="scroll" />
            </div>
            <div className="min-w-[min(100%,260px)] flex-1">
              <p className="text-[15px] text-lx-muted">{data.courseTitle ? "Текущий курс" : "Мои уроки"}</p>
              <h2 className="mt-0.5 truncate text-[34px] leading-tight text-lx-text sm:text-[38px]">
                {data.courseTitle ?? data.current?.title ?? "Уроки ещё не назначены"}
              </h2>
              {data.current ? (
                <>
                  {locked ? (
                    <>
                      <p className="mt-1 text-[15px] text-lx-cream">
                        Урок {locked.index} из {data.current.total}
                        <span className="text-lx-muted"> · {locked.title}</span>
                      </p>
                      <p className="mt-1.5 flex items-start gap-1.5 text-[15px] text-lx-cream" role="status">
                        <Lock className="mt-[3px] h-4 w-4 shrink-0 text-lx-sand" aria-hidden />
                        <span>
                          Следующий урок откроется в день занятия
                          {locked.opensIso && <span className="block text-lx-muted">Занятие: {classDate(locked.opensIso)}</span>}
                        </span>
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-[15px] text-lx-cream">
                      {data.programDone ? "Все уроки программы пройдены — программа завершена" : <>Урок {data.current.index} из {data.current.total}</>}
                      {data.courseTitle && !data.programDone && <span className="text-lx-muted"> · {data.current.title}</span>}
                    </p>
                  )}
                  <div className="mt-3 flex items-center gap-3">
                    <Bar value={lessonPct} label="Пройдено уроков курса" className="max-w-[300px] flex-1" />
                    <span className="text-[15px] font-medium tabular-nums text-lx-cream">{lessonPct}%</span>
                  </div>
                </>
              ) : (
                <p className="mt-1 text-[15px] text-lx-muted">Как только преподаватель откроет урок, он появится здесь.</p>
              )}
            </div>
            {data.current && locked && (
              <Link
                href={`/student/lessons/${data.current.lessonId}`}
                title={data.current.title}
                className="lx-btn-ghost inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold"
              >
                <RotateCcw className="h-4 w-4" aria-hidden /> Повторить предыдущий урок
              </Link>
            )}
            {data.current && !locked && (
              <Link
                href={`/student/lessons/${data.current.lessonId}`}
                data-paw
                className="lx-btn-sand inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold"
              >
                {passed ? "Повторить урок" : data.current.status === "IN_PROGRESS" ? "Продолжить урок" : "Начать урок"} <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
              </Link>
            )}
          </div>
          {data.current && locked && (
            <div className="mt-4 flex flex-wrap gap-1.5 border-t border-lx-cream/12 pt-4">
              <Chip icon={BookOpen}>{locked.durationMinutes} мин</Chip>
            </div>
          )}
          {data.current && !locked && (
            <div className="mt-4 flex flex-wrap gap-1.5 border-t border-lx-cream/12 pt-4">
              <Chip icon={BookOpen}>{data.current.durationMinutes} мин</Chip>
              {data.current.exercises > 0 && <Chip icon={ClipboardCheck} href={`/student/lessons/${data.current.lessonId}?block=exercises`}>Упражнений: {data.current.exercises}</Chip>}
              {data.current.flashcards > 0 && <Chip icon={Layers} href={`/student/lessons/${data.current.lessonId}?block=flashcards`}>Карточек: {data.current.flashcards}</Chip>}
              {data.current.prevId && <Chip icon={ArrowRight} flip href={`/student/lessons/${data.current.prevId}`}>Предыдущий урок</Chip>}
            </div>
          )}
          <Link href="/student/program" aria-label="Как устроена программа" className="absolute end-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-lx-cream/35 text-lx-cream hover:bg-lx-cream/10">
            <Info className="h-4 w-4" />
          </Link>
        </section>

        <Link href="/student/progress" className="lx-glass lx-rim group flex flex-col items-center justify-center p-5 text-center">
          <span className="font-display text-title text-lx-cream">Мой уровень</span>
          <span className="relative mt-1 flex h-[120px] w-[160px] items-center justify-center">
            <Laurel className="absolute inset-0 h-full w-full text-lx-sand" />
            <span className="relative flex flex-col items-center">
              <span className="font-display text-[40px] font-semibold leading-none text-lx-text [font-size-adjust:none]">{getLevelLabel(data.level)}</span>
            </span>
          </span>
          <span className="text-xs text-lx-muted group-hover:text-lx-cream">Подробнее о прогрессе</span>
        </Link>
      </div>

      {data.rateLesson && <RateLesson lesson={data.rateLesson} />}
      {data.nextEvent && <LessonTicket event={data.nextEvent} teacherName={data.teacher?.name ?? null} />}

      {data.askTelegram && (
        <div className="lx-glass lx-rim mt-4 flex flex-col gap-3 rounded-3xl p-5 sm:flex-row sm:items-center">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-lx-sand/15 text-lx-sand">
            <Bell className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-lx-text">Напоминания об уроках в Telegram</p>
            <p className="text-sm text-lx-muted">Подключите Telegram — пришлём напоминание вечером накануне урока и за 15 минут до начала.</p>
          </div>
          <Link href="/student/settings#telegram" data-paw className="lx-btn-sand inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold">
            Подключить
          </Link>
        </div>
      )}

      {/* Four quick panels */}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile icon={CalendarDays} title="Календарь" href="/student/calendar">
          {data.nextEvent ? (
            <>
              <span className="block truncate">{data.nextEvent.title}</span>
              <span className="block first-letter:uppercase"><LocalDateTime iso={data.nextEvent.iso} /></span>
            </>
          ) : (
            <span>Занятие пока не назначено</span>
          )}
        </Tile>
        <Tile icon={ClipboardCheck} title="Домашнее задание" href="/student/homework" badge={data.homeworkOpen || undefined}>
          {data.homeworkOpen ? (
            <>
              <span className="block">{plural(data.homeworkOpen, "задание", "задания", "заданий")}</span>
              {data.homeworkNextDue && <span className="block">До <LocalDateTime iso={data.homeworkNextDue} withWeekday={false} /></span>}
            </>
          ) : (
            <span>Всё сдано</span>
          )}
        </Tile>
        <Tile icon={Layers} title="Карточки слов" href="/student/flashcards">
          <span className="block">{plural(data.cardsTotal, "слово", "слова", "слов")}</span>
          <span className="block">К повторению: {data.cardsDue}</span>
        </Tile>
        <Tile icon={BarChart3} title="Мой прогресс" href="/student/progress">
          <span className="block">Пройдено уроков: {data.completedLessons} из {data.totalLessons}</span>
          <span className="block font-display text-title font-semibold text-lx-text [font-size-adjust:none]">{progress}%</span>
        </Tile>
      </div>

      {/* Route, goals, milestones */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.85fr)]">
        <RouteCard levels={data.levels} />

        <section className="lx-glass lx-rim p-5" aria-labelledby="goals-title">
          <h2 id="goals-title" className="flex items-center gap-2.5 text-[24px] text-lx-text">
            <Target className="h-6 w-6 text-lx-sand" strokeWidth={1.5} /> Ближайшие цели
          </h2>
          {data.goalsText && <p className="mt-2 line-clamp-3 text-small leading-snug text-lx-muted">{data.goalsText}</p>}
          {data.upcoming.length ? (
            <ul className="mt-3 divide-y divide-lx-cream/10">
              {data.upcoming.map((u) => (
                <li key={u.lessonId}>
                  <Link
                    href={u.open ? `/student/lessons/${u.lessonId}` : "/student/lessons"}
                    className="flex items-center gap-3 py-2.5 text-[14.5px] text-lx-cream hover:text-lx-text"
                  >
                    {u.done ? (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[linear-gradient(180deg,#f6e6cc,#dfbd91)] text-lx-on-sand"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /></span>
                    ) : (
                      <span className="h-6 w-6 shrink-0 rounded-md border border-lx-cream/45" aria-hidden="true" />
                    )}
                    <span className="min-w-0 flex-1 truncate">{u.title}</span>
                    <span className="sr-only">{u.done ? "пройден" : "впереди"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-lx-muted">Цели появятся вместе с первыми уроками.</p>
          )}
        </section>

        <section className="lx-glass lx-rim p-5 lg:col-span-2 xl:col-span-1" aria-labelledby="ach-title">
          <h2 id="ach-title" className="flex items-center gap-2.5 text-[24px] text-lx-text">
            <Star className="h-6 w-6 text-lx-sand" strokeWidth={1.5} /> Достижения
          </h2>
          <ul className="mt-4 flex flex-wrap gap-2.5">
            {milestones.map((m) => (
              <li key={m.label} title={m.label} className="group relative">
                <span
                  className={cn(
                    "flex h-[58px] w-[52px] items-center justify-center [clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)]",
                    m.done ? "bg-[linear-gradient(180deg,#f6dcaa,#b8884f)]" : "bg-lx-cream/12",
                  )}
                >
                  <span className={cn("flex h-[52px] w-[46px] items-center justify-center [clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)]", m.done ? "bg-[#0f4a4b]" : "bg-[#0b3c3f]")}>
                    <m.icon className={cn("h-5 w-5", m.done ? "text-lx-sand" : "text-lx-muted/50")} strokeWidth={1.5} />
                  </span>
                </span>
                <span className="sr-only">{m.label}: {m.done ? "получено" : "ещё впереди"}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[15px] text-lx-cream">{earned} из {milestones.length}</p>
          <Bar value={pct(earned, milestones.length)} label="Получено достижений" className="mt-2" />
          <p className="mt-3 text-xs text-lx-muted">{milestones.find((m) => !m.done)?.label ? `Следующее: ${milestones.find((m) => !m.done)!.label.toLowerCase()}` : "Все вехи пройдены"}</p>
        </section>
      </div>

      {/* Communication and the full list */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <FeedbackPanel feedback={data.feedback} notes={data.notes} teacher={data.teacher} studentInitial={data.studentInitial} />
        <PlaylistPanel lessons={data.playlist} currentId={data.currentAssignmentId} homework={data.homework} flashcardsDue={data.cardsDue} />
      </div>

      <div className="pointer-events-none mt-2 hidden justify-end lg:flex">
        <div className="pointer-events-auto flex items-end">
          {/* Little Ember (3D) where the teacher keeps her on; the drawn fox is her fallback */}
          <EmberSlot section="adult-dashboard" label="Лисичка Little Ember — ваша помощница" fallback={<FoxCompanion width={340} />} />
          <Lantern className="-ms-10 mb-2 h-[110px] w-[68px]" />
        </div>
      </div>
    </div>
  )
}

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10, m100 = n % 100
  const w = m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many
  return `${n} ${w}`
}

export function Bar({ value, label, className }: { value: number; label: string; className?: string }) {
  return (
    <div
      className={cn("h-2.5 overflow-hidden rounded-full bg-lx-deep/60 shadow-[inset_0_0_0_1px_rgba(246,230,204,0.18)]", className)}
      role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}
    >
      <div className="h-full rounded-full bg-[linear-gradient(90deg,#f6e6cc,#dfbd91)] shadow-[0_0_10px_rgba(223,189,145,0.6)]" style={{ width: `${Math.max(2, value)}%` }} />
    </div>
  )
}

export function Chip({ icon: Icon, children, href, flip }: { icon: typeof BookOpen; children: React.ReactNode; href?: string; flip?: boolean }) {
  const cls = "inline-flex h-8 items-center gap-1.5 rounded-full border border-lx-cream/18 bg-lx-cream/6 px-3 text-xs font-medium text-lx-cream"
  const inner = <><Icon className={cn("h-3.5 w-3.5 text-lx-sand", flip && "rotate-180")} strokeWidth={1.75} />{children}</>
  return href ? <Link href={href} className={cn(cls, "hover:bg-lx-cream/12")}>{inner}</Link> : <span className={cls}>{inner}</span>
}

export function Tile({ icon: Icon, title, href, badge, children }: { icon: typeof BookOpen; title: string; href: string; badge?: number; children: React.ReactNode }) {
  return (
    <Link href={href} className="lx-glass lx-rim group relative flex min-h-[132px] gap-3.5 p-5 pe-4 transition-transform duration-200 hover:-translate-y-0.5">
      <span className="relative shrink-0 pt-0.5">
        <Icon className="h-10 w-10 text-lx-sand drop-shadow-[0_0_8px_rgba(223,189,145,0.35)]" strokeWidth={1.1} />
        {badge ? <span className="absolute -end-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#f9dcae,#d9a26a)] px-1 text-[11px] font-bold text-lx-on-sand">{badge}</span> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-[clamp(17px,1.45vw,21px)] leading-tight text-lx-text">{title}</span>
        <span className="mt-1.5 block space-y-0.5 text-small text-lx-cream/90">{children}</span>
      </span>
      <span className="absolute bottom-4 end-4 flex h-9 w-9 items-center justify-center rounded-full border border-lx-cream/45 text-lx-cream transition-colors group-hover:bg-lx-cream/12">
        <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
      </span>
    </Link>
  )
}

function RouteCard({ levels }: { levels: StudentHomeData["levels"] }) {
  // A winding path from the bottom left up to the top right, one portal per level
  const pts = [[48, 188], [126, 168], [204, 182], [282, 142], [356, 108], [430, 92], [506, 54]]
  const path = pts.map(([x, y], i) => (i === 0 ? `M${x} ${y}` : `S${(pts[i - 1][0] + x) / 2} ${y + 26} ${x} ${y}`)).join(" ")
  return (
    <section className="lx-glass lx-rim relative overflow-hidden p-0" aria-labelledby="route-title">
      <div className="absolute inset-0 opacity-70"><RouteVignette kind="stairs" /></div>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,52,55,0.75),rgba(8,52,55,0.35)_40%,rgba(8,52,55,0.7))]" />
      <div className="relative p-5">
        <h2 id="route-title" className="flex items-center gap-2.5 text-[24px] text-lx-text">
          <MapIcon className="h-6 w-6 text-lx-sand" strokeWidth={1.5} /> Мой маршрут обучения
        </h2>
        <svg viewBox="0 0 560 240" className="mt-1 h-auto w-full" role="img" aria-label="Уровни иврита от А0 до Хей; текущий выделен">
          <path d={path} fill="none" stroke="#ffd796" strokeWidth="5" strokeLinecap="round" opacity="0.5" filter="url(#route-glow)" />
          <path d={path} fill="none" stroke="#fff1d4" strokeWidth="2" strokeDasharray="1 9" strokeLinecap="round" />
          <defs>
            <filter id="route-glow"><feGaussianBlur stdDeviation="3" /></filter>
            <radialGradient id="route-node"><stop offset="0" stopColor="#fff5e0" /><stop offset="1" stopColor="#d9b27f" /></radialGradient>
          </defs>
          {levels.map((l, i) => {
            const [x, y] = pts[i]
            const cur = l.state === "current"
            return (
              <g key={l.code}>
                {cur && <circle cx={x} cy={y} r="40" fill="#ffd796" opacity="0.25" filter="url(#route-glow)" />}
                <path d={`M${x - 31} ${y + 20} L${x - 31} ${y - 6} A31 31 0 0 1 ${x + 31} ${y - 6} L${x + 31} ${y + 20} Z`}
                  fill={cur ? "url(#route-node)" : l.state === "done" ? "rgba(246,230,204,0.35)" : "rgba(8,52,55,0.85)"}
                  stroke={cur ? "#fff1d4" : "rgba(246,230,204,0.55)"} strokeWidth="1.5" />
                <text x={x} y={y + 6} textAnchor="middle" fontSize={getLevelLabel(l.code).length > 4 ? 14 : 18} fontWeight="600"
                  fill={cur ? "#142d2c" : "#fff5e5"} fontFamily="var(--font-manrope), sans-serif">{getLevelLabel(l.code)}</text>
                <text x={x} y={y + 40} textAnchor="middle" fontSize="13.5" fill={cur ? "#ffe2b0" : "#c5dad4"} fontFamily="var(--font-manrope), sans-serif">
                  {cur ? "Сейчас" : l.state === "done" ? "Пройден" : "Впереди"}
                </text>
              </g>
            )
          })}
        </svg>
        <Link href="/student/program" className="lx-btn-ghost mt-1 inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm">
          <Sparkles className="h-4 w-4 text-lx-sand" /> Открыть мою программу
        </Link>
      </div>
    </section>
  )
}

export function Laurel({ className }: { className?: string }) {
  // Leaves along two arcs that meet under the level, like a wreath
  const cx = 80, cy = 62, r = 50
  const leaves: Array<{ x: number; y: number; rot: number; side: number }> = []
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const deg = 250 - i * 17
      const t = (deg * Math.PI) / 180
      const x = side === -1 ? cx + r * Math.cos(t) : cx - r * Math.cos(t)
      const y = cy - r * Math.sin(t)
      const dir = (Math.atan2(Math.cos(t), Math.sin(t)) * 180) / Math.PI
      const tilt = i % 2 ? 28 : -28
      leaves.push({ x, y, rot: side === -1 ? dir + tilt : 180 - dir - tilt, side })
    }
  }
  return (
    <svg viewBox="0 0 160 124" className={className} aria-hidden="true">
      <path d={`M${cx - r * 0.34} ${cy + r * 0.94} A${r} ${r} 0 0 1 ${cx - r * 0.5} ${cy - r * 0.86}`} fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.8" />
      <path d={`M${cx + r * 0.34} ${cy + r * 0.94} A${r} ${r} 0 0 0 ${cx + r * 0.5} ${cy - r * 0.86}`} fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.8" />
      {leaves.map((l, i) => (
        <path key={i} d="M0 0 C5 -6 13 -6 18 0 C13 5 5 5 0 0 Z" fill="currentColor" opacity={0.65 + (i % 8) * 0.04}
          transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.rot.toFixed(1)})`} />
      ))}
      <path d={`M${cx - 10} ${cy + r + 4} L${cx} ${cy + r - 4} L${cx + 10} ${cy + r + 4}`} fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  )
}
