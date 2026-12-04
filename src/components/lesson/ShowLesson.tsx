"use client"

import { useEffect, useState } from "react"
import { Minus, Plus, X } from "lucide-react"
import StudentLessonView from "@/components/student/StudentLessonView"

const SIZES = [1, 1.15, 1.3, 1.5, 1.75, 2]
const KEY = "alef-show-size"

type Lesson = React.ComponentProps<typeof StudentLessonView>["lesson"]

/**
 * The lesson for the shared screen: material, exercises and cards, the way the student sees them,
 * without the teacher's notes. Nothing is saved; the text size is the teacher's (remembered on this device).
 */
export function ShowLesson({ lesson }: { lesson: Lesson }) {
  const [size, setSize] = useState(2)

  useEffect(() => {
    const raw = window.localStorage.getItem(KEY)
    const saved = raw === null ? NaN : Number(raw)
    // Reading the saved size once on open; the page renders with the default first
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (Number.isInteger(saved) && saved >= 0 && saved < SIZES.length) setSize(saved)
  }, [])

  function change(next: number) {
    const v = Math.max(0, Math.min(SIZES.length - 1, next))
    setSize(v)
    window.localStorage.setItem(KEY, String(v))
  }

  const button = "flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink hover:border-ink-3 disabled:opacity-40"

  const controls = (
    <div className="flex items-center gap-1.5">
      <span className="hidden text-xs text-ink-3 lg:inline">Размер текста</span>
      <button type="button" className={button} onClick={() => change(size - 1)} disabled={size === 0} aria-label="Мельче" title="Мельче">
        <Minus className="h-4 w-4" />
      </button>
      <button type="button" className={button} onClick={() => change(size + 1)} disabled={size === SIZES.length - 1} aria-label="Крупнее" title="Крупнее">
        <Plus className="h-4 w-4" />
      </button>
      <button type="button" className={button} onClick={() => window.close()} aria-label="Закрыть" title="Закрыть вкладку">
        <X className="h-4 w-4" />
      </button>
    </div>
  )

  return <StudentLessonView lesson={lesson} isPreview show={{ zoom: SIZES[size], controls }} />
}
