"use client"

import { useState } from "react"
import { GraduationCap, Plus, UserRound } from "lucide-react"
import { CourseCard, FilterChip, IconButton, SearchBar, TopicPill } from "@/components/ds"
import { TOPIC_META, topicCategory } from "@/lib/topics"
import { TOPIC_ICONS } from "./StudentProgramSidebar"

export interface TeacherSidebarData {
  firstName: string
  students: Array<{ id: string; name: string; levelLabel: string; level: string; activeLessons: number }>
  lessons: Array<{ id: string; title: string; levelLabel: string; status: string }>
  courses: Array<{ id: string; title: string; levelLabel: string; lessons: number }>
  homeworkToReview: number
}

type Tab = "students" | "lessons" | "courses"

// Level → palette tone, so a student's colour matches across the app
const LEVEL_TONES: Record<string, string> = {
  ZERO: "var(--ds-powder)",
  ALEF: "var(--ds-mint)",
  ALEF_PLUS: "var(--ds-mint)",
  BET: "var(--ds-lavgray)",
  GIMEL: "var(--ds-lavgray)",
  DALET: "var(--ds-beige)",
  HE: "var(--ds-beige)",
  YAEL: "var(--ds-course)",
}

const STATUS_LABEL: Record<string, string> = { DRAFT: "черновик", PUBLISHED: "опубликован", ARCHIVED: "в архиве" }

export function TeacherProgramSidebar({ data }: { data: TeacherSidebarData }) {
  const [tab, setTab] = useState<Tab>("students")
  const [query, setQuery] = useState("")
  const q = query.trim().toLowerCase()

  return (
    <div className="flex flex-col gap-4 p-5 xl:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-ink-2">Здравствуйте, {data.firstName}</p>
          <h1 className="mt-1 text-[32px] font-normal leading-[1.08] tracking-[-0.045em] text-ink">
            Рабочее
            <br />
            пространство
          </h1>
        </div>
        <IconButton label="Новый урок" icon={Plus} href="/teacher/lessons/new" />
      </div>

      <SearchBar
        value={query}
        onChange={setQuery}
        placeholder={tab === "students" ? "Найти ученика" : tab === "lessons" ? "Найти урок" : "Найти программу"}
        label="Поиск в рабочем пространстве"
      />

      <div className="flex gap-1.5" role="group" aria-label="Что показать">
        <FilterChip active={tab === "students"} onClick={() => setTab("students")}>Ученики</FilterChip>
        <FilterChip active={tab === "lessons"} onClick={() => setTab("lessons")}>Уроки</FilterChip>
        <FilterChip active={tab === "courses"} onClick={() => setTab("courses")}>Программы</FilterChip>
      </div>

      <CourseCard
        title="Студия иврита"
        description="Ученики, уроки и работы на проверку"
        href="/teacher/analytics"
        stats={[
          { label: "Учеников", value: data.students.length },
          { label: "На проверке", value: data.homeworkToReview },
        ]}
        action={<IconButton label="Добавить ученика" icon={Plus} href="/teacher/students/new" className="bg-white/70" />}
      />

      <div className="flex flex-col gap-1.5">
        {tab === "students" && (() => {
          const list = data.students.filter((s) => s.name.toLowerCase().includes(q))
          if (!list.length) return <Empty />
          return list.map((s) => (
            <TopicPill
              key={s.id}
              title={s.name}
              subtitle={`${s.levelLabel} · уроков в работе: ${s.activeLessons}`}
              color={LEVEL_TONES[s.level] ?? "var(--ds-nested)"}
              icon={UserRound}
              href={`/teacher/students/${s.id}`}
            />
          ))
        })()}

        {tab === "lessons" && (() => {
          const list = data.lessons.filter((l) => l.title.toLowerCase().includes(q))
          if (!list.length) return <Empty />
          return list.map((l) => {
            const cat = topicCategory(l.title)
            return (
              <TopicPill
                key={l.id}
                title={l.title}
                subtitle={`${l.levelLabel} · ${STATUS_LABEL[l.status] ?? l.status.toLowerCase()}`}
                color={TOPIC_META[cat].color}
                icon={TOPIC_ICONS[cat]}
                href={`/teacher/lessons/${l.id}`}
              />
            )
          })
        })()}

        {tab === "courses" && (() => {
          const list = data.courses.filter((c) => c.title.toLowerCase().includes(q))
          if (!list.length) return <Empty />
          return list.map((c) => (
            <TopicPill
              key={c.id}
              title={c.title}
              subtitle={`${c.levelLabel} · уроков: ${c.lessons}`}
              color="var(--ds-nested)"
              icon={GraduationCap}
              href={`/teacher/courses/${c.id}`}
            />
          ))
        })()}
      </div>
    </div>
  )
}

function Empty() {
  return <p className="px-2 py-4 text-center text-xs text-ink-2">Ничего не найдено</p>
}
