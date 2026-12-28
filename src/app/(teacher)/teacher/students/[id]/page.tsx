export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getLevelLabel, formatDate } from "@/lib/utils"
import { StudentLevelForm } from "@/components/teacher/StudentLevelForm"
import { CabinetPicker } from "@/components/teacher/CabinetPicker"
import { SchoolLessonsPanel } from "@/components/teacher/SchoolLessonAssign"
import { cabinetOf } from "@/lib/student-cabinet"
import { schoolLessonLabel } from "@/lib/school-lessons"
import { fromStudentClass, listSchoolLessons, schoolLessonsForStudent } from "@/server/services/school-lessons"
import { SchoolGradeControl } from "@/components/teacher/SchoolLessonEditor"
import { YaelPrepToggle } from "@/components/yael/YaelTeacherControls"
import { StudentInfoEditForm } from "@/components/teacher/StudentInfoEditForm"
import { ArchiveStudentButton } from "@/components/teacher/ArchiveStudentButton"
import { UnarchiveStudentButton } from "@/components/teacher/UnarchiveStudentButton"
import { ResetStudentPasswordForm } from "@/components/teacher/ResetStudentPasswordForm"
import { DeleteStudentButton } from "@/components/teacher/DeleteStudentButton"
import EnrollmentPanel from "@/components/teacher/EnrollmentPanel"
import { StudentAccessButton } from "@/components/teacher/StudentAccessButton"
import { LessonAssignPanel } from "@/components/teacher/LessonAssignPanel"
import { LessonPackagesPanel } from "@/components/teacher/LessonPackagesPanel"
import { StudentProgramBuilder } from "@/components/teacher/StudentProgramBuilder"
import { CoveredInClassPanel } from "@/components/teacher/CoveredInClassPanel"
import { studentLessonAccess } from "@/server/services/lesson-access"
import { studentPackages } from "@/server/services/lesson-packages"
import {
  ChevronLeft, Mail, Phone, MessageCircle, BookOpen,
  ClipboardList, Calendar, User, Target, Globe, CheckCircle2,
  AlertCircle, Clock, Plus, Archive,
  MessagesSquare,
} from "lucide-react"

interface Props { params: Promise<{ id: string }> }

const LEVEL_COLORS: Record<string, string> = {
  ZERO: "bg-gray-100 text-gray-700",
  ALEF: "bg-blue-100 text-blue-700",
  ALEF_PLUS: "bg-indigo-100 text-indigo-700",
  BET: "bg-violet-100 text-violet-700",
  GIMEL: "bg-purple-100 text-purple-700",
  DALET: "bg-fuchsia-100 text-fuchsia-700",
  HE: "bg-pink-100 text-pink-700",
  YAEL: "bg-rose-100 text-rose-700",
}

const HW_STATUS: Record<string, { label: string; color: string; icon: typeof Clock }> = {
  NOT_STARTED: { label: "Не начато", color: "bg-gray-100 text-gray-600", icon: Clock },
  IN_PROGRESS: { label: "Выполняется", color: "bg-blue-100 text-blue-700", icon: Clock },
  SUBMITTED: { label: "На проверке", color: "bg-orange-100 text-orange-700", icon: AlertCircle },
  REVIEWED: { label: "Проверено", color: "bg-green-100 text-green-700", icon: CheckCircle2 },
  OVERDUE: { label: "Просрочено", color: "bg-red-100 text-red-700", icon: AlertCircle },
}

export default async function StudentProfilePage({ params }: Props) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) redirect("/login")

  const { id } = await params

  const [student, allCourses, allLessons, lessonAssignments] = await Promise.all([
    db.studentProfile.findFirst({
      where: { id, teacherId: teacher.id },
      include: {
        user: { select: { email: true, createdAt: true } },
        homeworks: {
          orderBy: { createdAt: "desc" },
          take: 5,
          include: { lesson: { select: { titleRu: true } } },
        },
        lessonFeedback: {
          orderBy: { createdAt: "desc" },
          take: 10,
          select: { id: true, stars: true, comment: true, event: { select: { title: true, startAt: true } } },
        },
        enrollments: {
          include: {
            course: { select: { id: true, titleRu: true, level: true, _count: { select: { lessons: true } } } },
          },
          orderBy: { enrolledAt: "desc" },
        },
        _count: {
          select: {
            homeworks: true,
            // Lessons taken out of the programme (SKIPPED) keep the student's results but are not «assigned»
            lessonAssignments: { where: { status: { not: "SKIPPED" } } },
            diagnostics: true,
          },
        },
      },
    }),
    db.course.findMany({
      where: { deletedAt: null, isPublished: true },
      select: { id: true, titleRu: true, level: true, isPublished: true, _count: { select: { lessons: true } } },
      orderBy: { titleRu: "asc" },
    }),
    db.lesson.findMany({
      where: { authorId: session.user.id, deletedAt: null },
      select: { id: true, titleRu: true, level: true, status: true },
      orderBy: { titleRu: "asc" },
    }),
    db.lessonAssignment.findMany({
      where: { studentId: id, status: { not: "SKIPPED" } },
      include: { lesson: { select: { id: true, titleRu: true, level: true, status: true } } },
      orderBy: { position: "asc" },
    }),
  ])

  if (!student) redirect("/teacher/students")

  // «Прошли на уроке»: the student's programme in order, the teacher's other lessons, and what is marked
  const access = await studentLessonAccess(student.id)
  const programmeTitles = new Map((await db.lesson.findMany({
    where: { id: { in: access.order } }, select: { id: true, titleRu: true },
  })).map((l) => [l.id, l.titleRu]))
  const inProgramme = new Set(access.order)
  const coveredDay = (d: Date) => d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "Asia/Jerusalem" })

  // School lessons: what the student sees now (added one by one or by class) and what can still be added
  const [schoolAll, schoolSeen, schoolRows] = await Promise.all([
    listSchoolLessons(), schoolLessonsForStudent(student),
    db.schoolLessonProgress.findMany({ where: { studentId: student.id }, select: { lessonId: true, bestScore: true, playedCount: true } }),
  ])
  const schoolRow = new Map(schoolRows.map((r) => [r.lessonId, r]))
  const seenIds = new Set(schoolSeen.map((l) => l.id))
  const schoolOption = (l: (typeof schoolAll)[number]) => ({ id: l.id, title: l.title, emoji: l.emoji, label: schoolLessonLabel(l) })
  const schoolGiven = schoolSeen.map((l) => {
    const r = schoolRow.get(l.id)
    return { ...schoolOption(l), score: r && r.playedCount > 0 ? r.bestScore : null, fromClass: fromStudentClass(l, student) }
  })

  const doneHomeworks = student._count.homeworks
  const pendingHomeworks = student.homeworks.filter((h) => h.status === "SUBMITTED").length

  const initials = `${student.firstName.charAt(0)}${student.lastName.charAt(0)}`.toUpperCase()
  const fullName = `${student.firstName} ${student.lastName}`

  const isArchived = !!student.archivedAt

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Back */}
      <Link
        href={isArchived ? "/teacher/students?filter=archived" : "/teacher/students"}
        className="inline-flex items-center gap-1 text-small text-muted-foreground hover:text-foreground transition-colors"
      >
        <ChevronLeft className="w-4 h-4 rtl:-scale-x-100" /> {isArchived ? "Архив учеников" : "Все ученики"}
      </Link>

      {/* Archived banner */}
      {isArchived && (
        <div className="flex items-center justify-between gap-4 bg-orange-50 border border-orange-200 rounded-card px-4 py-3">
          <div className="flex items-center gap-2 text-orange-800">
            <Archive className="w-4 h-4 shrink-0" />
            <span className="text-small font-medium">Ученик в архиве — вход в систему заблокирован</span>
          </div>
          <UnarchiveStudentButton studentId={student.id} />
        </div>
      )}

      {/* Header */}
      <div className="bg-card border rounded-card p-6">
        <div className="flex items-start gap-5">
          <div className="h-16 w-16 rounded-full bg-gradient-to-br from-violet-400 to-indigo-500 flex items-center justify-center shrink-0 shadow-sm">
            <span className="text-white text-title font-bold">{initials}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">{fullName}</h1>
              <Badge className={LEVEL_COLORS[student.currentLevel] ?? ""}>
                {getLevelLabel(student.currentLevel)}
              </Badge>
              {student.isActive ? (
                <span className="inline-flex items-center gap-1 text-label text-green-600 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" />
                  Активен
                </span>
              ) : (
                <span className="text-label text-muted-foreground">Неактивен</span>
              )}
            </div>
            <p className="text-small text-muted-foreground">{student.user.email}</p>
            <p className="text-label text-muted-foreground mt-0.5">
              Ученик с {formatDate(student.enrolledAt)}
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2 shrink-0">
            <Button asChild size="sm" variant="outline">
              <Link href={`/teacher/messages?s=${student.id}`}>
                <MessagesSquare className="w-3.5 h-3.5 me-1.5" />
                Написать
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href={`/teacher/homework/new?studentId=${student.id}`}>
                <Plus className="w-3.5 h-3.5 me-1.5" />
                Задать ДЗ
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-card border rounded-card p-4 text-center">
          <BookOpen className="w-5 h-5 mx-auto mb-2 text-violet-500" />
          <p className="text-title font-bold">{student._count.lessonAssignments}</p>
          <p className="text-label text-muted-foreground mt-0.5">уроков назначено</p>
        </div>
        <div className="bg-card border rounded-card p-4 text-center">
          <ClipboardList className="w-5 h-5 mx-auto mb-2 text-blue-500" />
          <p className="text-title font-bold">{doneHomeworks}</p>
          <p className="text-label text-muted-foreground mt-0.5">заданий всего</p>
          {pendingHomeworks > 0 && (
            <p className="text-label text-orange-600 font-medium mt-1">{pendingHomeworks} на проверке</p>
          )}
        </div>
        <div className="bg-card border rounded-card p-4 text-center">
          <Target className="w-5 h-5 mx-auto mb-2 text-green-500" />
          <p className="text-title font-bold">{student._count.diagnostics}</p>
          <p className="text-label text-muted-foreground mt-0.5">диагностик</p>
        </div>
      </div>

      {/* Paid lessons: how many are left */}
      <LessonPackagesPanel studentId={student.id} summary={await studentPackages(student.id)} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Contacts */}
        <div className="bg-card border rounded-card p-5 space-y-3">
          <h2 className="text-small font-semibold text-foreground">Контакты</h2>
          <InfoRow icon={<Mail className="w-4 h-4" />} label="Email" value={student.user.email} />
          {student.phone && (
            <InfoRow icon={<Phone className="w-4 h-4" />} label="Телефон" value={student.phone} />
          )}
          {student.telegram && (
            <InfoRow icon={<MessageCircle className="w-4 h-4" />} label="Telegram" value={student.telegram} />
          )}
          {student.whatsapp && (
            <InfoRow icon={<MessageCircle className="w-4 h-4" />} label="WhatsApp" value={student.whatsapp} />
          )}
          {!student.phone && !student.telegram && !student.whatsapp && (
            <p className="text-small text-muted-foreground">Только email</p>
          )}
        </div>

        {/* Details */}
        <div className="bg-card border rounded-card p-5 space-y-3">
          <h2 className="text-small font-semibold text-foreground">О ученике</h2>
          {student.dateOfBirth && (
            <InfoRow icon={<Calendar className="w-4 h-4" />} label="Дата рождения" value={formatDate(student.dateOfBirth)} />
          )}
          {student.age && (
            <InfoRow icon={<User className="w-4 h-4" />} label="Возраст" value={`${student.age} лет`} />
          )}
          {student.country && (
            <InfoRow icon={<Globe className="w-4 h-4" />} label="Страна" value={student.country} />
          )}
          <InfoRow icon={<Globe className="w-4 h-4" />} label="Родной язык" value={student.nativeLanguage === "ru" ? "Русский" : student.nativeLanguage} />
          {student.goals && (
            <InfoRow icon={<Target className="w-4 h-4" />} label="Цели" value={student.goals} />
          )}
          {student.isMinor && student.guardianName && (
            <InfoRow icon={<User className="w-4 h-4" />} label="Родитель" value={`${student.guardianName}${student.guardianContact ? ` · ${student.guardianContact}` : ""}`} />
          )}
          <StudentInfoEditForm
            studentId={student.id}
            current={{
              age: student.age ?? null,
              country: student.country ?? null,
              phone: student.phone ?? null,
              goals: student.goals ?? null,
              guardianName: student.guardianName ?? null,
              guardianContact: student.guardianContact ?? null,
              isMinor: student.isMinor,
            }}
          />
        </div>
      </div>

      {/* Lesson ratings: what the student said after the lessons, seen only by the teacher */}
      <div className="bg-card border rounded-card p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-small font-semibold text-foreground">⭐ Оценки уроков</h2>
          {student.lessonFeedback.length > 0 && (
            <span className="text-label text-muted-foreground">
              Средняя: {(student.lessonFeedback.reduce((a, f) => a + f.stars, 0) / student.lessonFeedback.length).toFixed(1)} из 5
              {student.lessonFeedback.length === 10 ? " (последние 10)" : ""}
            </span>
          )}
        </div>
        {student.lessonFeedback.length ? (
          <ul className="mt-3 divide-y">
            {student.lessonFeedback.map((f) => (
              <li key={f.id} className="py-2.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-small">
                  <span className="text-amber-500 tracking-wider" aria-label={`${f.stars} из 5`}>{"★".repeat(f.stars)}<span className="text-muted-foreground/40">{"★".repeat(5 - f.stars)}</span></span>
                  <span className="text-muted-foreground">{formatDate(f.event.startAt)} · {f.event.title}</span>
                </div>
                {f.comment && <p className="mt-1 text-small text-foreground whitespace-pre-line break-words">{f.comment}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-small text-muted-foreground">Ученик ещё не оценивал уроки. После урока в его кабинете появится вопрос «Как прошёл урок?».</p>
        )}
      </div>

      {/* Password reset */}
      <div className="bg-card border rounded-card p-5">
        <h2 className="text-small font-semibold text-foreground mb-1">Пароль ученика</h2>
        <p className="text-label text-muted-foreground mb-3">
          Если ученик не может войти — задайте новый пароль и сообщите ему
        </p>
        <ResetStudentPasswordForm studentId={student.id} />
      </div>

      {/* Student access */}
      <div className="bg-card border rounded-card p-5">
        <h2 className="text-small font-semibold text-foreground mb-1">🔑 Доступ ученика</h2>
        <p className="text-label text-muted-foreground mb-3">
          Создайте временную ссылку, чтобы зайти в кабинет этого ученика
        </p>
        <StudentAccessButton studentId={student.id} studentEmail={student.user.email} />
      </div>

      {/* YAEL exam preparation */}
      <div className="bg-card border rounded-card p-5">
        <h2 className="text-small font-semibold text-foreground mb-1">🎓 Готовится к YAEL / YAELNET</h2>
        <p className="text-label text-muted-foreground mb-3">
          Ученик увидит тренировочные экзамены в формате YAEL. <Link href="/teacher/yael" className="underline">Тесты и результаты →</Link>
        </p>
        <YaelPrepToggle studentId={student.id} on={student.yaelPrep} />
      </div>

      {/* Whose cabinet: adult, 12+, or a children's one */}
      <div className="bg-card border rounded-card p-5">
        <h2 className="text-small font-semibold text-foreground mb-1">Какой кабинет видит ученик</h2>
        <p className="text-label text-muted-foreground mb-3">
          Выберите по возрасту. Результаты и уроки при смене кабинета сохраняются. <Link href="/teacher/kids" className="underline">Детские уроки →</Link>
        </p>
        <CabinetPicker key={cabinetOf(student)} studentId={student.id} cabinet={cabinetOf(student)} />
      </div>

      {/* Israeli school grade and the bagrut */}
      <div className="bg-card border rounded-card p-5">
        <h2 className="text-small font-semibold text-foreground mb-1">🏫 Израильская школа и багрут</h2>
        <p className="text-label text-muted-foreground mb-3">
          Выберите класс, и ученик увидит все уроки этого класса, а если готовится к багруту, ещё и уроки к экзамену. Или добавьте отдельные уроки ниже. <Link href="/teacher/kids" className="underline">Уроки по программе →</Link>
        </p>
        <SchoolGradeControl studentId={student.id} grade={student.schoolGrade} bagrutTrack={student.bagrutTrack} />
        <SchoolLessonsPanel studentId={student.id} given={schoolGiven} others={schoolAll.filter((l) => l.isActive && !seenIds.has(l.id)).map(schoolOption)} />
      </div>

      {/* Change level */}
      <div className="bg-card border rounded-card p-5">
        <h2 className="text-small font-semibold text-foreground mb-3">Уровень иврита</h2>
        <StudentLevelForm studentId={student.id} currentLevel={student.currentLevel} />
      </div>

      {/* A programme picked for this student from all the courses */}
      <StudentProgramBuilder
        studentId={student.id}
        level={student.currentLevel}
        courseTitle={student.enrollments.find((e) => e.isActive)?.course.titleRu ?? null}
      />

      {/* Lessons gone through in class, out of order: open at once for repeating */}
      <CoveredInClassPanel
        studentId={student.id}
        programme={access.order.map((id, i) => ({ id, title: programmeTitles.get(id) ?? "", n: i + 1 }))}
        others={allLessons.filter((l) => l.status === "PUBLISHED" && !inProgramme.has(l.id)).map((l) => ({ id: l.id, title: l.titleRu }))}
        covered={[...access.covered].map(([id, d]) => ({ id, title: programmeTitles.get(id) ?? "", day: coveredDay(d) }))}
      />

      {/* Lesson assignments */}
      <LessonAssignPanel
        studentId={student.id}
        allLessons={allLessons as never}
        assignments={lessonAssignments as never}
      />

      {/* Course enrollments */}
      <EnrollmentPanel
        studentId={student.id}
        enrollments={student.enrollments}
        availableCourses={allCourses}
      />

      {/* Recent homeworks */}
      <div className="bg-card border rounded-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-small font-semibold text-foreground">Последние задания</h2>
          <Button asChild variant="outline" size="sm">
            <Link href={`/teacher/homework?studentId=${student.id}`}>
              Все задания
            </Link>
          </Button>
        </div>

        {student.homeworks.length === 0 ? (
          <div className="text-center py-6 text-small text-muted-foreground">
            Заданий пока нет.{" "}
            <Link href={`/teacher/homework/new?studentId=${student.id}`} className="text-primary underline underline-offset-2">
              Создать первое
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {student.homeworks.map((hw) => {
              const cfg = HW_STATUS[hw.status] ?? HW_STATUS.NOT_STARTED
              const Icon = cfg.icon
              return (
                <Link
                  key={hw.id}
                  href={`/teacher/homework/${hw.id}`}
                  className="flex items-center gap-3 p-3 rounded-chip hover:bg-muted/50 transition-colors group"
                >
                  <span className={`inline-flex items-center gap-1 text-label px-2 py-0.5 rounded-full font-medium shrink-0 ${cfg.color}`}>
                    <Icon className="w-3 h-3" />
                    {cfg.label}
                  </span>
                  <span className="flex-1 text-small font-medium truncate group-hover:text-primary transition-colors">
                    {hw.title}
                  </span>
                  {hw.lesson && (
                    <span className="text-label text-muted-foreground shrink-0 hidden sm:block">{hw.lesson.titleRu}</span>
                  )}
                  {hw.dueDate && (
                    <span className="text-label text-muted-foreground shrink-0">
                      до {new Date(hw.dueDate).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
                    </span>
                  )}
                </Link>
              )
            })}
          </div>
        )}
      </div>

      {/* Danger zone */}
      <div className="border border-destructive/20 rounded-card p-5 space-y-4">
        <h2 className="text-small font-semibold text-destructive">Опасная зона</h2>
        {!isArchived && (
          <div>
            <p className="text-label text-muted-foreground mb-2">
              Архивировать — ученик пропадёт из списка, данные сохранятся.
            </p>
            <ArchiveStudentButton studentId={student.id} />
          </div>
        )}
        <div>
          <p className="text-label text-muted-foreground mb-2">
            Удалить навсегда — все данные будут уничтожены, email освободится для повторной регистрации.
          </p>
          <DeleteStudentButton studentId={student.id} studentName={student.firstName} />
        </div>
      </div>
    </div>
  )
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="text-muted-foreground mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0">
        <p className="text-label text-muted-foreground leading-none mb-0.5">{label}</p>
        <p className="text-small text-foreground break-words">{value}</p>
      </div>
    </div>
  )
}
