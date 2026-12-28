export const dynamic = "force-dynamic"

import Link from "next/link"
import { redirect } from "next/navigation"
import { Plus } from "lucide-react"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { currentTeacherId } from "@/server/services/demo"
import { cn } from "@/lib/utils"
import { listKidsLessons } from "@/server/services/kids"
import { KidsLessonActions } from "@/components/teacher/KidsControls"
import { PLAY_NAMES, playWords } from "@/lib/kids-play"
import { MissionActions } from "@/components/teacher/MissionEditor"
import { listMissions } from "@/server/services/missions"
import { KidsAddSection } from "@/components/teacher/KidsAddSection"
import { SchoolLessonActions } from "@/components/teacher/SchoolLessonEditor"
import { GiveSchoolLesson } from "@/components/teacher/SchoolLessonAssign"
import { fromStudentClass, listSchoolLessons } from "@/server/services/school-lessons"
import { BAGRUT_TRACKS, gradeLabel, normalizeTrack } from "@/lib/school-curriculum"
import { allQuestions, schoolLessonLabel } from "@/lib/school-lessons"

export const metadata = { title: "Детские уроки" }

export default async function TeacherKidsPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const teacherId = (await currentTeacherId()) ?? "-"
  const [lessons, kids, missions, schoolLessons, everyone] = await Promise.all([
    listKidsLessons(),
    db.studentProfile.findMany({ where: { teacherId, isKid: true, archivedAt: null }, select: { id: true, firstName: true, lastName: true, kidAge: true } }),
    listMissions(),
    listSchoolLessons(),
    db.studentProfile.findMany({
      where: { teacherId, archivedAt: null },
      select: { id: true, firstName: true, lastName: true, schoolGrade: true, bagrutTrack: true, schoolProgress: { select: { lessonId: true } } },
      orderBy: [{ schoolGrade: "asc" }, { firstName: "asc" }],
    }),
  ])
  const schoolStudents = everyone.filter((s) => s.schoolGrade || s.bagrutTrack)
  // For every lesson: who already sees it, by class or because it was added by hand
  const whoSees = (l: (typeof schoolLessons)[number]) => everyone.map((s) => ({
    id: s.id, name: `${s.firstName} ${s.lastName}`.trim(), has: fromStudentClass(l, s) || s.schoolProgress.some((p) => p.lessonId === l.id),
  }))
  // Bagrut first, then the grades from the oldest: the bagrut is what matters most now
  const schoolGroups = [
    { key: "bagrut", title: "Багрут по ивриту", items: schoolLessons.filter((l) => l.bagrut), href: "/teacher/kids/school/new?bagrut=1" },
    ...Array.from({ length: 12 }, (_, i) => 12 - i).map((g) => ({
      key: String(g), title: gradeLabel(g), items: schoolLessons.filter((l) => !l.bagrut && l.grade === g), href: `/teacher/kids/school/new?grade=${g}`,
    })),
  ]
  const schoolWho = (s: (typeof schoolStudents)[number]) => {
    const track = normalizeTrack(s.bagrutTrack)
    return [s.schoolGrade ? gradeLabel(s.schoolGrade) : "", track ? `багрут · ${BAGRUT_TRACKS[track].he}` : ""].filter(Boolean).join(", ")
  }
  const ageLabel = (a: string) => (a === "teen" ? "9–12" : a === "older" ? "6–8, читает" : "6–8")

  return (
    <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8 sm:py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-h3 font-normal tracking-[-0.035em] text-ink">Детские уроки</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-2">
            Уроки-игры для детей от 6 лет на 45–60 минут: три части с разминками, картинки, «найди картинку», «пары», «лопни шарик», «нарисуй букву» и звёзды за каждый урок. Если урок прервался, ребёнок продолжит с той же части.
            Сказка, детектив, ролевая игра и игра на двоих короче: 10–20 минут. Они видны тому возрасту, который выбран в уроке.
            Дети видят уроки, если на странице ученика выбран детский кабинет.
          </p>
        </div>
      </div>

      <KidsAddSection />

      <p className="mt-4 text-sm text-ink-2">
        {kids.length
          ? <>Детский режим включён у: {kids.map((k, i) => <span key={k.id}>{i ? ", " : ""}<Link href={`/teacher/students/${k.id}`} className="font-medium text-ink underline underline-offset-2">{k.firstName} {k.lastName}</Link> ({ageLabel(k.kidAge)})</span>)}</>
          : "Детский режим пока не включён ни у одного ученика."}
      </p>

      <ul className="mt-5 divide-y divide-neutral-soft rounded-panel border border-line px-4">
        {lessons.length === 0 && <li className="py-6 text-center text-sm text-ink-2">Уроков пока нет.</li>}
        {lessons.map((l) => (
          <li key={l.id} className={cn("flex items-center gap-3 py-3", !l.isActive && "opacity-55")}>
            <span className="w-7 text-center text-xs tabular-nums text-ink-3">{l.sortOrder}</span>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[24px]">{l.emoji}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ink">{l.title}</p>
              <p className="truncate text-xs text-ink-2">
                {l.play && <span className="font-medium text-ink">{PLAY_NAMES[l.play.play.kind]} · {l.play.ages.length ? l.play.ages.map(ageLabel).join(", ") : "возраст не выбран"} · </span>}
                {l.kind === "letters"
                  ? <>Буквы: <span className="font-hebrew text-sm" dir="rtl">{l.letters.join(" ")}</span></>
                  : l.words.map((w) => `${w.emoji} ${w.ru}`).join(" · ")}
              </p>
            </div>
            <KidsLessonActions id={l.id} isActive={l.isActive} />
          </li>
        ))}
      </ul>

      <div className="mt-10 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-title font-normal tracking-[-0.03em] text-ink">Уроки по школьной программе и багрут</h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-2">
            По программе Министерства образования для каждого класса א–יב и к багруту по ивриту (שאלון 281). Ученик видит уроки своего класса,
            а если готовится к багруту — ещё и уроки к экзамену по своей системе. Класс выбирается на странице ученика. Отдельный урок любого класса можно добавить ученику кнопкой под уроком.
          </p>
        </div>
        <Link href="/teacher/kids/school/new" className="ds-press inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-white hover:bg-ink-hover">
          <Plus className="h-4 w-4" /> Новый урок
        </Link>
      </div>
      <p className="mt-3 text-sm text-ink-2">
        {schoolStudents.length
          ? <>Класс выбран у: {schoolStudents.map((s, i) => <span key={s.id}>{i ? ", " : ""}<Link href={`/teacher/students/${s.id}`} className="font-medium text-ink underline underline-offset-2">{s.firstName} {s.lastName}</Link> ({schoolWho(s)})</span>)}</>
          : "Класс пока не выбран ни у одного ученика."}
      </p>
      <div className="mt-4 space-y-3">
        {schoolGroups.filter((g) => g.items.length || g.key === "bagrut").map((g) => (
          <section key={g.key} className="rounded-panel border border-line px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[15px] font-medium text-ink">{g.title} <span className="text-ink-3">· {g.items.length}</span></h3>
              <Link href={g.href} className="ds-press inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium text-ink hover:bg-neutral-soft"><Plus className="h-3.5 w-3.5" /> Урок</Link>
            </div>
            {g.items.length === 0
              ? <p className="py-3 text-sm text-ink-2">Уроков пока нет.</p>
              : (
                <ul className="mt-1 divide-y divide-neutral-soft">
                  {g.items.map((l) => (
                    <li key={l.id}>
                      <div className={cn("flex items-center gap-3 py-3", !l.isActive && "opacity-55")}>
                      <span className="w-7 text-center text-xs tabular-nums text-ink-3">{l.sortOrder}</span>
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-[24px]">{l.emoji}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{l.title}</p>
                        <p className="truncate text-xs text-ink-2">{l.bagrut ? `${schoolLessonLabel(l)} · ` : ""}{l.topic} · {allQuestions(l.content).length} заданий{l.content.reading.text ? " · текст" : ""}{l.content.writing.task ? " · письмо" : ""}</p>
                      </div>
                      <SchoolLessonActions id={l.id} isActive={l.isActive} />
                      </div>
                      {l.isActive && <GiveSchoolLesson lessonId={l.id} title={l.title} students={whoSees(l)} />}
                    </li>
                  ))}
                </ul>
              )}
          </section>
        ))}
        <p className="text-xs text-ink-2">Другие классы появятся здесь, когда вы добавите в них первый урок (кнопка «Новый урок»).</p>
      </div>

      <div className="mt-10 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-title font-normal tracking-[-0.03em] text-ink">Миссии для 9–12 лет</h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-2">
            «Путешествие по Израилю» с героями Ноамом и Майей. Есть миссии-игры, у каждой свой ход, и миссии из шести частей: комикс, тренировка,
            диалог, правило дня, чтение по ролям и испытание на 60 секунд. Очки опыта, уровни и значки. Видят ученики с детским режимом «9–12 лет».
          </p>
        </div>
        <Link href="/teacher/kids/missions/new" className="ds-press inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-white hover:bg-ink-hover">
          <Plus className="h-4 w-4" /> Новая миссия
        </Link>
      </div>
      <ul className="mt-5 divide-y divide-neutral-soft rounded-panel border border-line px-4">
        {missions.length === 0 && <li className="py-6 text-center text-sm text-ink-2">Миссий пока нет.</li>}
        {missions.map((m) => (
          <li key={m.id} className={cn("flex items-center gap-3 py-3", !m.isActive && "opacity-55")}>
            <span className="w-7 text-center text-xs tabular-nums text-ink-3">{m.sortOrder}</span>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-[24px]">{m.emoji}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ink">{m.title}{m.place ? ` · ${m.place}` : ""}</p>
              <p className="truncate text-xs text-ink-2">
                {m.play
                  ? <><span className="font-medium text-ink">{PLAY_NAMES[m.play.play.kind]}</span> · {playWords(m.play.play).map((w) => `${w.emoji} ${w.ru}`).join(" · ")}</>
                  : <>{m.content.words.length} слов · {m.content.comic.length} реплик · {m.content.dialog.length} ходов диалога · правило: {m.content.rule.title || "—"}</>}
              </p>
            </div>
            <MissionActions id={m.id} isActive={m.isActive} />
          </li>
        ))}
      </ul>
    </div>
  )
}
