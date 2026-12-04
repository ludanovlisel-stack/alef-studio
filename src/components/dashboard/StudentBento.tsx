"use client"

import Link from "next/link"
import { useState } from "react"
import {
  ArrowLeft, ArrowRight, BookOpen, CalendarDays, CheckCircle2, ClipboardList, Layers, Maximize2,
  Lock, MessageCircle, MoreHorizontal, NotebookPen, Phone, Play,
} from "lucide-react"
import { ChatThread } from "@/components/messages/ChatThread"
import { EmptyState, IconButton, LessonItem, PanelHeader, SegmentedControl } from "@/components/ds"
import { TOPIC_META, topicCategory } from "@/lib/topics"
import { cn } from "@/lib/utils"

export interface CanvasLesson {
  lessonId: string
  title: string
  description: string | null
  durationMinutes: number
  exercises: number
  flashcards: number
  status: string
  index: number
  total: number
  prevId: string | null
  nextId: string | null
}

/* ---------- Top: current lesson canvas ---------- */

export function LessonCanvasHero({ lesson, nextEvent }: { lesson: CanvasLesson | null; nextEvent: string | null }) {
  if (!lesson) {
    return (
      <section className="relative flex min-h-[320px] flex-col overflow-hidden rounded-[24px] bg-surface p-6">
        <EmptyState icon={BookOpen} title="Уроки ещё не назначены" text="Как только преподаватель откроет урок, он появится здесь." />
      </section>
    )
  }
  const cat = topicCategory(lesson.title)
  const pct = lesson.total ? Math.round(((lesson.index - 1) / lesson.total) * 100) : 0

  return (
    <section
      className="relative flex min-h-[320px] flex-col overflow-hidden rounded-[24px] p-5 sm:p-7"
      style={{ background: `linear-gradient(135deg, ${TOPIC_META[cat].color} 0%, var(--ds-course) 58%, var(--ds-nested) 100%)` }}
      aria-label="Текущий урок"
    >
      <HeroDecor />

      <div className="relative z-10 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-ink-2">
            Урок {lesson.index} из {lesson.total} · {TOPIC_META[cat].label}
          </p>
          <h2 className="mt-1 max-w-[30ch] text-[30px] font-normal leading-[1.1] tracking-[-0.04em] text-ink sm:text-[34px]">
            {lesson.title}
          </h2>
        </div>
        <IconButton label="Открыть урок" icon={Maximize2} href={`/student/lessons/${lesson.lessonId}`} className="bg-white/75" />
      </div>

      {lesson.description && (
        <p className="relative z-10 mt-3 max-w-[52ch] text-[14.5px] leading-relaxed text-ink-2">{lesson.description}</p>
      )}

      <div className="relative z-10 mt-4 flex flex-wrap gap-1.5">
        {[
          { icon: BookOpen, label: `${lesson.durationMinutes} мин` },
          { icon: ClipboardList, label: `Упражнений: ${lesson.exercises}`, href: lesson.exercises > 0 ? `/student/lessons/${lesson.lessonId}?block=exercises` : undefined },
          { icon: Layers, label: `Карточек: ${lesson.flashcards}`, href: lesson.flashcards > 0 ? `/student/lessons/${lesson.lessonId}?block=flashcards` : undefined },
          ...(nextEvent ? [{ icon: CalendarDays, label: `Занятие ${nextEvent}`, href: "/student/calendar" }] : []),
        ].map((c: { icon: typeof BookOpen; label: string; href?: string }) => {
          const inner = <><c.icon className="h-3.5 w-3.5" strokeWidth={1.75} />{c.label}</>
          const cls = "inline-flex h-8 items-center gap-1.5 rounded-full bg-white/55 px-3 text-xs font-medium text-ink"
          return c.href
            ? <Link key={c.label} href={c.href} className={`${cls} ds-press hover:bg-white`}>{inner}</Link>
            : <span key={c.label} className={cls}>{inner}</span>
        })}
      </div>

      <div className="relative z-10 mt-auto flex flex-wrap items-center gap-3 pt-6">
        {lesson.prevId ? (
          <Link href={`/student/lessons/${lesson.prevId}`} className="ds-press inline-flex h-10 items-center gap-2 rounded-full bg-white/70 px-4 text-sm font-medium text-ink hover:bg-white">
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> Назад
          </Link>
        ) : null}
        <div className="flex min-w-[140px] flex-1 items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/50" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Пройдено уроков">
            <div className="h-full rounded-full bg-ink" style={{ width: `${Math.max(2, pct)}%` }} />
          </div>
          <span className="text-xs font-medium tabular-nums text-ink-2">{pct}%</span>
        </div>
        <Link
          href={`/student/lessons/${lesson.lessonId}`}
          className="ds-press inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-white hover:bg-ink-hover"
        >
          <Play className="h-4 w-4" />
          {lesson.status === "IN_PROGRESS" ? "Продолжить урок" : "Начать урок"}
        </Link>
        {lesson.nextId ? (
          <Link href={`/student/lessons/${lesson.nextId}`} className="ds-press inline-flex h-10 items-center gap-2 rounded-full bg-white/70 px-4 text-sm font-medium text-ink hover:bg-white">
            Далее <ArrowRight className="h-4 w-4 rtl:rotate-180" />
          </Link>
        ) : null}
      </div>
    </section>
  )
}

function HeroDecor() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <span className="absolute -end-6 -top-10 select-none font-hebrew text-[220px] leading-none text-white/35">ע</span>
      <span className="absolute bottom-[-40px] end-[22%] select-none font-hebrew text-[150px] leading-none text-white/25">ב</span>
      <span className="absolute -bottom-16 -start-10 h-56 w-56 rounded-full bg-white/20 blur-2xl" />
    </div>
  )
}

/* ---------- Bottom left: feedback & notes ---------- */

export interface FeedbackItem { id: string; title: string; feedback: string; date: string; score: number | null }
export interface NoteItem { id: string; text: string; date: string; fromTeacher: boolean }
export interface TeacherContact { name: string; phone: string | null; telegram: string | null; whatsapp: string | null }

export function FeedbackPanel({
  feedback, notes, teacher, studentInitial,
}: { feedback: FeedbackItem[]; notes: NoteItem[]; teacher: TeacherContact | null; studentInitial: string }) {
  const [tab, setTab] = useState<"messages" | "feedback" | "notes">("messages")
  const teacherInitial = (teacher?.name ?? "П").trim()[0]?.toUpperCase() ?? "П"
  const full = { messages: { href: "/student/messages", label: "Вся переписка" }, feedback: { href: "/student/homework", label: "Все задания" }, notes: { href: "/student/notes", label: "Все заметки" } }[tab]

  return (
    <section className="flex min-h-[300px] flex-col rounded-[24px] bg-surface p-5" aria-label="Обратная связь и заметки">
      <PanelHeader
        title="Связь с преподавателем"
        subtitle={teacher?.name ? `${teacher.name} · сообщения, отзывы и заметки` : "Сообщения, отзывы и заметки"}
        action={<IconButton label={full.label} icon={Maximize2} href={full.href} tone="ghost" className="border border-line" />}
      />

      <div className="mt-3">
        <SegmentedControl
          tone="neutral"
          value={tab}
          onChange={setTab}
          options={[
            { value: "messages", label: "Сообщения" },
            { value: "feedback", label: `Отзывы${feedback.length ? ` · ${feedback.length}` : ""}` },
            { value: "notes", label: `Заметки${notes.length ? ` · ${notes.length}` : ""}` },
          ]}
        />
      </div>

      {tab === "messages" ? (
        <ChatThread
          viewerIsTeacher={false}
          myInitial={studentInitial}
          otherInitial={teacherInitial}
          emptyText="Напишите преподавателю вопрос — ответ появится здесь."
          placeholder="Написать преподавателю…"
          className="mt-3 min-h-[220px] flex-1"
        />
      ) : (
      <div className="mt-3 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto scrollbar-thin pe-1">
        {tab === "feedback" && (feedback.length === 0 ? (
          <EmptyState icon={MessageCircle} title="Пока нет отзывов" text="Когда преподаватель проверит домашнее задание, его комментарий появится здесь." />
        ) : feedback.map((f) => (
          <div key={f.id} className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-course text-xs font-semibold">{teacherInitial}</span>
            <div className="min-w-0 max-w-[85%]">
              <div className="rounded-[18px] rounded-ss-[6px] bg-neutral-soft px-3.5 py-2.5 text-[13.5px] leading-snug text-ink">
                <p className="mb-0.5 text-xs font-medium text-ink-2">{f.title}{f.score !== null ? ` · ${f.score} баллов` : ""}</p>
                {f.feedback}
              </div>
              <p className="mt-1 text-[11px] text-ink-3">{f.date}</p>
            </div>
          </div>
        )))}

        {tab === "notes" && (notes.length === 0 ? (
          <EmptyState icon={NotebookPen} title="Заметок пока нет" text="Записывайте вопросы к преподавателю и важные мысли после урока." />
        ) : notes.map((n) => (
          <div key={n.id} className={cn("flex items-start gap-2.5", !n.fromTeacher && "flex-row-reverse")}>
            <span className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold", n.fromTeacher ? "bg-course" : "bg-mint")}>
              {n.fromTeacher ? teacherInitial : studentInitial}
            </span>
            <div className={cn("min-w-0 max-w-[85%]", !n.fromTeacher && "text-end")}>
              <div className={cn(
                "whitespace-pre-line rounded-[18px] px-3.5 py-2.5 text-start text-[13.5px] leading-snug text-ink",
                n.fromTeacher ? "rounded-ss-[6px] bg-neutral-soft" : "rounded-se-[6px] bg-shell",
              )}>
                {n.text}
              </div>
              <p className="mt-1 text-[11px] text-ink-3">{n.date}</p>
            </div>
          </div>
        )))}
      </div>

      )}

      {teacher && (teacher.telegram || teacher.whatsapp || teacher.phone) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {teacher.telegram && (
            <a href={`https://t.me/${teacher.telegram.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer"
              className="ds-press inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-xs font-medium text-ink hover:bg-neutral-soft">
              <MessageCircle className="h-3.5 w-3.5" /> Telegram
            </a>
          )}
          {teacher.whatsapp && (
            <a href={`https://wa.me/${teacher.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer"
              className="ds-press inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-xs font-medium text-ink hover:bg-neutral-soft">
              <Phone className="h-3.5 w-3.5" /> WhatsApp
            </a>
          )}
          {teacher.phone && (
            <a href={`tel:${teacher.phone}`}
              className="ds-press inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-xs font-medium text-ink hover:bg-neutral-soft">
              <Phone className="h-3.5 w-3.5" /> Позвонить
            </a>
          )}
        </div>
      )}
    </section>
  )
}

/* ---------- Bottom right: playlist ---------- */

export interface PlaylistLesson {
  assignmentId: string; lessonId: string; title: string; durationMinutes: number; status: string
  /** «Откроется 12 декабря»: the lesson is not open yet */
  lockNote?: string | null
}
export interface PlaylistHomework { id: string; title: string; due: string | null; status: string; overdue: boolean }

const HW_STATUS: Record<string, string> = {
  NOT_STARTED: "не начато", IN_PROGRESS: "в процессе", NEEDS_REVISION: "доработать",
  SUBMITTED: "отправлено", REVIEWED: "проверено", OVERDUE: "просрочено",
}

export function PlaylistPanel({
  lessons, currentId, homework, flashcardsDue,
}: { lessons: PlaylistLesson[]; currentId: string | null; homework: PlaylistHomework[]; flashcardsDue: number }) {
  const [tab, setTab] = useState<"lessons" | "homework" | "cards">("lessons")
  const currentIdx = lessons.findIndex((l) => l.assignmentId === currentId)

  return (
    <section className="flex min-h-[300px] flex-col rounded-[24px] bg-panel-lilac p-4 sm:p-5" aria-label="Содержание обучения">
      <PanelHeader
        title="Мои уроки"
        subtitle={lessons.length ? `${currentIdx >= 0 ? `Урок ${currentIdx + 1} из ${lessons.length}` : `${lessons.length} уроков`}` : "Уроков пока нет"}
        action={<IconButton label="Все уроки" icon={MoreHorizontal} href="/student/lessons" />}
      />
      <div className="mt-3">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "lessons", label: "Уроки" },
            { value: "homework", label: `Д/З${homework.length ? ` · ${homework.length}` : ""}` },
            { value: "cards", label: "Карточки" },
          ]}
        />
      </div>

      <div className="mt-3 flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto scrollbar-thin pe-0.5">
        {tab === "lessons" && (lessons.length === 0 ? (
          <EmptyState icon={BookOpen} title="Уроков пока нет" />
        ) : lessons.map((l, i) => (
          <LessonItem
            key={l.assignmentId}
            title={l.title}
            subtitle={l.status === "COMPLETED" ? "Пройден" : l.status === "IN_PROGRESS" ? "В процессе" : l.lockNote ?? `Урок ${i + 1}`}
            meta={`${l.durationMinutes} мин`}
            active={l.assignmentId === currentId}
            href={l.lockNote ? undefined : `/student/lessons/${l.lessonId}`}
            disabled={!!l.lockNote}
            icon={l.status === "COMPLETED" ? CheckCircle2 : l.lockNote ? Lock : Play}
          />
        )))}

        {tab === "homework" && (homework.length === 0 ? (
          <EmptyState icon={ClipboardList} title="Домашних заданий нет" />
        ) : homework.map((h) => (
          <LessonItem
            key={h.id}
            title={h.title}
            subtitle={`${HW_STATUS[h.status] ?? h.status.toLowerCase()}${h.due ? ` · до ${h.due}` : ""}${h.overdue ? " · просрочено" : ""}`}
            href={`/student/homework/${h.id}`}
            icon={ClipboardList}
          />
        )))}

        {tab === "cards" && (
          <>
            <LessonItem
              title={flashcardsDue ? `К повторению: ${flashcardsDue}` : "Всё повторено"}
              subtitle="Интервальное повторение слов"
              href="/student/flashcards"
              icon={Layers}
              active
            />
            <LessonItem title="Личный словарь" subtitle="Все слова из уроков" href="/student/flashcards" icon={BookOpen} />
          </>
        )}
      </div>
    </section>
  )
}
