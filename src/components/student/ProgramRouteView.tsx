import { CalendarDays, Clock, Target } from "lucide-react"
import { LessonRoute, type RouteLesson } from "./LessonRoute"
import { Bar } from "@/components/dashboard/StudentHome"
import { RouteVignette } from "@/components/brand/Illustrations"

export interface ProgramInfo {
  title: string
  level: string
  lessonsPerWeek: number
  minutesPerLesson: number
  startDate: string | null
  goals: string | null
}

/** «Моя программа»: the plan from the teacher and the route of lessons through it */
export function ProgramRouteView({ lessons, completed, program }: { lessons: RouteLesson[]; completed: number; program: ProgramInfo | null }) {
  const total = lessons.length
  // The same rule as everywhere else: 100% only when every lesson is passed
  const pct = total ? (completed >= total ? 100 : Math.min(99, Math.round((completed / total) * 100))) : 0
  return (
    <div className="p-4 sm:p-7">
      <header className="mx-auto max-w-3xl">
        <h1 className="text-h2 text-lx-text sm:text-h1">Мой маршрут</h1>
        <p className="mt-1 text-small text-lx-muted">
          {total > 0 ? `${completed} из ${total} уроков пройдено` : "Преподаватель ещё не назначил программу обучения"}
        </p>
      </header>

      {(program || total > 0) && (
        <section className="lx-glass lx-rim relative mx-auto mt-5 max-w-3xl overflow-hidden p-0">
          <div className="absolute inset-y-0 end-0 hidden w-1/2 opacity-50 sm:block">
            <RouteVignette kind="stairs" />
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(var(--lx-tint,8_52_55)/1),rgb(var(--lx-tint,8_52_55)/0.3))] rtl:bg-[linear-gradient(270deg,rgb(var(--lx-tint,8_52_55)/1),rgb(var(--lx-tint,8_52_55)/0.3))]" />
          </div>
          <div className="relative p-5 sm:p-6">
            {program && (
              <>
                <h2 className="text-h3 text-lx-text">{program.title}</h2>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-small text-lx-cream">
                  <span className="inline-flex items-center gap-1.5"><Target className="h-4 w-4 text-lx-sand" /> Уровень {program.level}</span>
                  <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-lx-sand" /> {program.lessonsPerWeek} занятий/нед · {program.minutesPerLesson} мин</span>
                  {program.startDate && (
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="h-4 w-4 text-lx-sand" />
                      Старт: {new Date(program.startDate).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}
                    </span>
                  )}
                </div>
                {program.goals && <p className="mt-3 max-w-xl border-t border-lx-cream/12 pt-3 text-small text-lx-muted">{program.goals}</p>}
              </>
            )}
            {total > 0 && (
              <div className="mt-4 flex max-w-md items-center gap-3">
                <span className="text-label text-lx-muted">Прогресс</span>
                <Bar value={pct} label="Пройдено уроков" className="flex-1" />
                <span className="text-small font-semibold tabular-nums text-lx-cream">{completed}/{total}</span>
              </div>
            )}
          </div>
        </section>
      )}

      <div className="mt-6">
        <LessonRoute lessons={lessons} prefKey="program-view" defaultView="route" />
      </div>
    </div>
  )
}
