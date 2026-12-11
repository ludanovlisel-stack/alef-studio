import Link from "next/link"
import { notFound } from "next/navigation"
import { emberStandOpen } from "../stand"
import { EmberStandOverride } from "@/components/ember/EmberSlot"
import { StudentHome, type StudentHomeData } from "@/components/dashboard/StudentHome"
import StudentLessonView from "@/components/student/StudentLessonView"
import type { ExerciseData } from "@/types/exercise"

export const dynamic = "force-dynamic"
export const metadata = { title: "Little Ember в кабинете — стенд", robots: { index: false, follow: false } }

// Made-up data only: no student, no database, nothing is saved (lessons are checked in the browser)
const home: StudentHomeData = {
  firstName: "Анна", level: "ALEF",
  levels: [{ code: "ZERO", state: "done" }, { code: "ALEF", state: "current" }, { code: "ALEF_PLUS", state: "ahead" }],
  goalsText: "Разговор в быту", courseTitle: "Иврит с нуля", courseSlug: null,
  current: { lessonId: "demo", title: "Знакомство", description: "Как представиться и спросить имя", durationMinutes: 60, exercises: 4, flashcards: 6, status: "IN_PROGRESS", index: 2, total: 12, prevId: null, nextId: null },
  nextLocked: null, completedLessons: 1, totalLessons: 12, programPercent: 8, programDone: false, nextEvent: null, rateLesson: null, askTelegram: false,
  homeworkOpen: 1, homeworkNextDue: null, homeworkDone: 3, cardsTotal: 24, cardsDue: 5,
  upcoming: [{ lessonId: "l3", title: "Числа 1–10", done: false, open: true }],
  feedback: [], notes: [], teacher: null, studentInitial: "А", playlist: [], currentAssignmentId: null, homework: [],
}

const exercises: ExerciseData[] = [
  { id: "e1", type: "SINGLE_CHOICE", level: "ZERO", sortOrder: 1, titleRu: "Выберите перевод", instructions: "Как сказать «спасибо»?",
    content: { question: "Спасибо — это…", options: ["שלום", "תודה", "בוקר טוב"] }, correctAnswer: { answer: "תודה" }, explanation: "תודה — «тода», спасибо." },
  { id: "e2", type: "SINGLE_CHOICE", level: "ZERO", sortOrder: 2, titleRu: "Приветствие", instructions: "Как сказать «привет»?",
    content: { question: "Привет — это…", options: ["שלום", "תודה"] }, correctAnswer: { answer: "שלום" } },
]

const lesson = {
  id: "demo", titleRu: "Знакомство", titleHe: "היכרות", descriptionRu: "Как представиться и спросить имя", level: "ZERO", durationMinutes: 60,
  content: [
    { type: "heading", text: "Как поздороваться" },
    { type: "text", text: "Самое частое приветствие в Израиле — шалом. Оно подходит и утром, и вечером." },
    { type: "example", he: "שלום, אני דנה. מה שמך?", transliteration: "шалом, ани Дана. ма шмэх?", ru: "Здравствуйте, я Дана. Как вас зовут?" },
    { type: "tip", text: "В ответ на «шалом» тоже говорят «шалом»." },
    { type: "table", headers: ["Иврит", "Перевод"], rows: [["שלום", "привет"], ["תודה", "спасибо"], ["בוקר טוב", "доброе утро"]] },
  ],
  exercises,
  flashcards: [],
}

/** Only on the test copy and the dev server: Little Ember inside the student's cabinet and a lesson, on made-up data */
export default async function StagingEmberPlatform({ searchParams }: { searchParams: Promise<{ view?: string; books?: string }> }) {
  if (!emberStandOpen()) notFound()
  const q = await searchParams
  const view = q.view === "lesson" ? "lesson" : "home"
  // ?books=0 / ?books=1: compare her with and without the stack of books on the real page
  const books = q.books === "0" ? false : q.books === "1" ? true : undefined
  return (
    <div>
      <nav className="flex gap-2 px-4 pt-4 text-small">
        <Link href="?view=home" className={view === "home" ? "text-lx-glow" : "text-lx-muted"}>Кабинет ученика</Link>
        <span className="text-lx-muted">·</span>
        <Link href="?view=lesson" className={view === "lesson" ? "text-lx-glow" : "text-lx-muted"}>Урок</Link>
        <span className="text-lx-muted">·</span>
        <Link href="/staging-ui/ember/control" className="text-lx-muted">Управление</Link>
        <span className="text-lx-muted">·</span>
        <Link href={`?view=${view}&books=1`} className={books === true ? "text-lx-glow" : "text-lx-muted"}>С книгами</Link>
        <Link href={`?view=${view}&books=0`} className={books === false ? "text-lx-glow" : "text-lx-muted"}>Без книг</Link>
      </nav>
      <EmberStandOverride value={books === undefined ? null : { books }}>
        {view === "home" ? <StudentHome data={home} /> : <StudentLessonView lesson={lesson} isPreview />}
      </EmberStandOverride>
    </div>
  )
}
