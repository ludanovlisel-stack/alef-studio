"use client"

import { useMemo, useState } from "react"
import {
  BookA, CheckCircle2, CircleDot, Headphones, Layers, Lock, MessagesSquare, MoreHorizontal,
  Puzzle, RotateCcw, Type, BookMarked,
} from "lucide-react"
import { CourseCard, FilterChip, IconButton, SearchBar, TopicPill } from "@/components/ds"
import { TOPIC_META, topicCategory, type TopicCategory } from "@/lib/topics"

export const TOPIC_ICONS: Record<TopicCategory, typeof Type> = {
  alphabet: Type,
  conversation: MessagesSquare,
  grammar: Puzzle,
  vocabulary: BookA,
  listening: Headphones,
  review: RotateCcw,
}

export interface ProgramLesson {
  lessonId: string
  title: string
  durationMinutes: number
  accessible: boolean
  /** «Откроется 12 декабря» for a lesson that is not open yet */
  lockNote?: string | null
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | null
}

export interface StudentProgramData {
  firstName: string
  levelLabel: string
  course: { title: string; description: string | null; slug: string } | null
  lessons: ProgramLesson[]
}

export function StudentProgramSidebar({ data }: { data: StudentProgramData }) {
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<TopicCategory | "all">("all")

  const withCat = useMemo(() => data.lessons.map((l, i) => ({ ...l, n: i + 1, cat: topicCategory(l.title) })), [data.lessons])
  const cats = useMemo(() => [...new Set(withCat.map((l) => l.cat))], [withCat])
  const visible = withCat.filter(
    (l) => (filter === "all" || l.cat === filter) && l.title.toLowerCase().includes(query.trim().toLowerCase()),
  )
  const done = data.lessons.filter((l) => l.status === "COMPLETED").length
  const progress = data.lessons.length ? (done / data.lessons.length) * 100 : 0

  return (
    <div className="flex flex-col gap-4 p-5 xl:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-ink-2">Шалом, {data.firstName}</p>
          <h1 className="mt-1 text-[32px] font-normal leading-[1.08] tracking-[-0.045em] text-ink">
            Моя программа
            <br />
            иврита
          </h1>
        </div>
        <IconButton label="Вся программа" icon={MoreHorizontal} href="/student/program" />
      </div>

      <SearchBar value={query} onChange={setQuery} placeholder="Найти урок" label="Найти урок в программе" />

      {cats.length > 1 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Фильтр по темам">
          <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>Все</FilterChip>
          {cats.map((c) => (
            <FilterChip key={c} active={filter === c} onClick={() => setFilter(filter === c ? "all" : c)}>
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: TOPIC_META[c].color }} aria-hidden="true" />
              {TOPIC_META[c].label}
            </FilterChip>
          ))}
        </div>
      )}

      <CourseCard
        title={data.course?.title ?? "Мои уроки"}
        description={data.course?.description ?? "Уроки, которые назначил преподаватель"}
        href={data.course ? `/student/courses/${data.course.slug}` : "/student/lessons"}
        stats={[
          { label: "Уроков", value: data.lessons.length },
          { label: "Уровень", value: data.levelLabel },
        ]}
        progress={data.lessons.length ? progress : undefined}
        action={<IconButton label="Все уроки" icon={MoreHorizontal} href="/student/lessons" tone="light" className="bg-white/70" />}
      />

      <div className="flex flex-col gap-1.5" aria-label="Уроки программы">
        {visible.length === 0 && <p className="px-2 py-4 text-center text-xs text-ink-2">Ничего не найдено</p>}
        {visible.map((l) => {
          const Icon = TOPIC_ICONS[l.cat]
          const locked = !l.accessible
          return (
            <TopicPill
              key={l.lessonId}
              title={l.title}
              subtitle={locked && l.lockNote ? `Урок ${l.n} · ${l.lockNote}` : `Урок ${l.n} · ${l.durationMinutes} мин${l.status === "IN_PROGRESS" ? " · в процессе" : ""}`}
              color={TOPIC_META[l.cat].color}
              icon={Icon}
              href={l.accessible ? `/student/lessons/${l.lessonId}` : undefined}
              disabled={locked}
              trailing={
                l.status === "COMPLETED" ? <CheckCircle2 className="h-4 w-4 shrink-0 text-ink" aria-label="Пройден" />
                : l.status === "IN_PROGRESS" ? <CircleDot className="h-4 w-4 shrink-0 text-ink" aria-label="В процессе" />
                : locked ? <Lock className="h-3.5 w-3.5 shrink-0 text-ink-2" aria-label="Ещё не открыт" />
                : undefined
              }
            />
          )
        })}
      </div>

      <div>
        <p className="mb-2 px-1 text-xs font-medium uppercase tracking-[0.06em] text-ink-3">Дополнительно</p>
        <div className="flex flex-col gap-1.5">
          <TopicPill title="Материалы" subtitle="Тексты, аудио и файлы" color="var(--ds-neutral-soft)" icon={BookMarked} href="/student/materials" />
          <TopicPill title="Карточки слов" subtitle="Личный словарь" color="var(--ds-neutral-soft)" icon={Layers} href="/student/flashcards" />
        </div>
      </div>
    </div>
  )
}
