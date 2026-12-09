import Link from "next/link"
import { Plus } from "lucide-react"
import { db } from "@/server/db"
import { cn, getLevelLabel } from "@/lib/utils"
import {
  isPracticeTaskSection, PRACTICE_AUTO_SOURCE, PRACTICE_META, PRACTICE_TASK_SECTIONS, type PracticeTaskSection,
} from "@/lib/practice"
import { getPracticeAutoSettings } from "@/server/services/practice"
import { EXERCISE_TYPE_LABELS, type ExerciseType } from "@/types/exercise"
import { nikud } from "@/components/ui/nikud-text"
import { PracticeAutoToggle, PracticeTaskActions, ReadingTextActions } from "@/components/teacher/PracticeControls"
import { listReadingTexts } from "@/server/services/reading"
import { PRACTICE_ICON } from "@/components/student/PracticeTiles"

// One line that tells the teacher which task this is, whatever its type
function taskPreview(content: unknown): string {
  const c = (content ?? {}) as Record<string, unknown>
  if (typeof c.question === "string") return c.question
  if (typeof c.text === "string") return c.text
  if (typeof c.source === "string") return c.source
  if (typeof c.instruction === "string") return c.instruction
  if (Array.isArray(c.pairs)) return (c.pairs as Array<{ left: string; right: string }>).map((p) => `${p.left} — ${p.right}`).join(", ")
  if (Array.isArray(c.words)) return (c.words as string[]).join(" ")
  return ""
}

export async function TeacherPracticeView({ sectionParam }: { sectionParam?: string }) {
  const section: PracticeTaskSection = isPracticeTaskSection(sectionParam) ? sectionParam : "words"

  const [auto, tasks, counts, texts] = await Promise.all([
    getPracticeAutoSettings(),
    db.exercise.findMany({
      where: { practiceSection: section },
      orderBy: { createdAt: "asc" },
      select: { id: true, type: true, level: true, titleRu: true, content: true, isActive: true },
    }),
    db.exercise.groupBy({ by: ["practiceSection"], where: { practiceSection: { not: null } }, _count: true }),
    section === "reading" ? listReadingTexts() : Promise.resolve([]),
  ])
  const countOf = (s: string) => counts.find((c) => c.practiceSection === s)?._count ?? 0
  const meta = PRACTICE_META[section]
  const activeCount = tasks.filter((t) => t.isActive).length

  return (
    <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8 sm:py-8">
      <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Практика учеников</h1>
      <p className="mt-1 max-w-2xl text-small text-ink-2">
        Здесь вы наполняете разделы «Практики», которые ученики видят у себя. Ваши задания показываются в первую очередь,
        автоматические добавляются до 10 вопросов — их можно отключить в каждом разделе.
      </p>

      <nav className="mt-6 flex flex-wrap gap-2" aria-label="Разделы практики">
        {PRACTICE_TASK_SECTIONS.map((s) => (
          <Link
            key={s}
            href={`/teacher/practice?section=${s}`}
            aria-current={s === section ? "page" : undefined}
            className={cn(
              "ds-press inline-flex h-11 items-center gap-2 rounded-full border px-4 text-small font-medium transition-colors",
              s === section ? "border-ink bg-ink text-white" : "border-line text-ink hover:bg-neutral-soft",
            )}
          >
            <SectionIcon section={s} className="h-4 w-4" />
            {PRACTICE_META[s].title}
            <span className={cn("text-label tabular-nums", s === section ? "text-white/70" : "text-ink-3")}>{countOf(s)}</span>
          </Link>
        ))}
        <Link
          href="/teacher/homework"
          className="ds-press inline-flex h-11 items-center gap-2 rounded-full border border-line px-4 text-small font-medium text-ink-2 hover:bg-neutral-soft"
        >
          <SectionIcon section="homework" className="h-4 w-4" /> Домашние задания ↗
        </Link>
      </nav>

      {section === "reading" && (
        <section className="mt-6 rounded-panel bg-yellow-50 p-5 sm:p-6" aria-labelledby="texts-title">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="texts-title" className="text-title font-normal tracking-[-0.03em] text-ink">Тексты для чтения</h2>
              <p className="mt-0.5 text-small text-ink-2">
                Ученик выбирает текст своего уровня, читает (по нажатию — чтение и перевод предложения) и отвечает на вопросы.
              </p>
            </div>
            <Link
              href="/teacher/practice/reading/new"
              className="ds-press inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-small font-medium text-white hover:bg-ink-hover"
            >
              <Plus className="h-4 w-4" /> Добавить текст
            </Link>
          </div>
          {texts.length === 0 ? (
            <p className="mt-4 text-small text-ink-2">Текстов пока нет.</p>
          ) : (
            <ul className="mt-4 divide-y divide-amber-200/60">
              {texts.map((t) => (
                <li key={t.id} className={cn("flex items-center gap-3 py-2.5", !t.isActive && "opacity-55")}>
                  <span className="inline-flex h-7 min-w-[64px] items-center justify-center rounded-full bg-white px-2.5 text-label font-medium text-ink">
                    {getLevelLabel(t.level, "ru")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-small font-medium text-ink">{t.title}</p>
                    <p className="truncate text-label text-ink-2">
                      {t.sentences.length} предл. · {t.questions.length} вопр.
                      {t.sentences[0] ? <> · <span className="font-hebrew" dir="rtl">{nikud(t.sentences[0].he)}</span></> : null}
                    </p>
                  </div>
                  <ReadingTextActions id={t.id} isActive={t.isActive} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="mt-6 rounded-panel border border-line p-5 sm:p-6" aria-labelledby="section-title">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="section-title" className="flex items-center gap-2 text-title font-normal tracking-[-0.03em] text-ink">
              <SectionIcon section={section} className="h-5 w-5 text-lx-sand" /> {meta.title}
              <span className="font-hebrew text-base text-ink-3" dir="rtl">{meta.he}</span>
            </h2>
            <p className="mt-0.5 text-small text-ink-2">
              {tasks.length
                ? `Ваших заданий: ${tasks.length}${activeCount !== tasks.length ? `, из них показываются ${activeCount}` : ""}`
                : "Своих заданий пока нет"}
            </p>
          </div>
          <Link
            href={`/teacher/exercises/new?section=${section}`}
            className="ds-press inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-small font-medium text-white hover:bg-ink-hover"
          >
            <Plus className="h-4 w-4" /> Добавить задание
          </Link>
        </div>

        <div className="mt-5 rounded-card bg-neutral-soft/60 p-4">
          <PracticeAutoToggle section={section} enabled={auto[section]} />
          <p className="mt-2 text-small text-ink-2">Откуда берутся: {PRACTICE_AUTO_SOURCE[section]}.</p>
          {(section === "words" || section === "reading" || section === "speaking") && (
            <p className="mt-1 text-small text-ink-2">
              Слова и фразы для них можно поправить в{" "}
              <Link href="/teacher/flashcards" className="font-medium text-ink underline underline-offset-2">карточках слов</Link>.
            </p>
          )}
          {!auto[section] && !activeCount && (
            <p className="mt-2 text-small font-medium text-rose-700">
              Сейчас раздел у учеников пустой: добавьте задания или включите автоматические.
            </p>
          )}
        </div>

        {tasks.length > 0 && (
          <ul className="mt-5 divide-y divide-neutral-soft">
            {tasks.map((t) => (
              <li key={t.id} className={cn("flex items-center gap-3 py-3", !t.isActive && "opacity-55")}>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-small font-medium text-ink">
                    {nikud(t.titleRu || EXERCISE_TYPE_LABELS[t.type as ExerciseType])}
                  </p>
                  <p className="truncate text-label text-ink-2">
                    {EXERCISE_TYPE_LABELS[t.type as ExerciseType]} · {getLevelLabel(t.level, "ru")}
                    {taskPreview(t.content) ? <> · {nikud(taskPreview(t.content))}</> : null}
                  </p>
                </div>
                <PracticeTaskActions id={t.id} isActive={t.isActive} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/** The drawn sign of a practice section, the same as on the student's tiles */
function SectionIcon({ section, className }: { section: keyof typeof PRACTICE_ICON; className?: string }) {
  const Icon = PRACTICE_ICON[section]
  return <Icon aria-hidden="true" className={className} strokeWidth={1.6} />
}
