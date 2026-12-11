"use client"

import { FoxCompanion } from "@/components/brand/FoxCompanion"
import { Fireflies } from "@/components/home/Ornaments"
import type { EmberAudience, EmberSection } from "@/lib/ember-settings"
import { EmberSlot, useEmberSection } from "./EmberSlot"

/**
 * A supportive word at the end of a lesson, in Hebrew with the translation. Chosen honestly from the real result:
 * praise only for a high score; otherwise warm encouragement to keep going (a low score is never called excellent).
 * The score itself is shown by the lesson as it is; nothing here changes it.
 */
export function cheerFor(correct: number, total: number): { he: string; ru: string; note: string } {
  if (total === 0) return { he: "עבודה יפה!", ru: "Отличная работа!", note: "Урок пройден до конца." }
  const share = correct / total
  if (correct === total) return { he: "כל הכבוד!", ru: "Молодец!", note: "Все задания выполнены верно." }
  if (share >= 0.8) return { he: "כל הכבוד!", ru: "Молодец!", note: "Почти всё верно — сильный результат." }
  if (share >= 0.6) return { he: "עבודה יפה!", ru: "Отличная работа!", note: "Большая часть заданий выполнена верно. Задания с ошибками стоит повторить." }
  if (share >= 0.4) return { he: "ממשיכים ללמוד!", ru: "Продолжаем учиться!", note: "Хорошая основа. Задания с ошибками стоит повторить — в следующий раз будет легче." }
  return { he: "ממשיכים ללמוד!", ru: "Продолжаем учиться!", note: "Ошибки — обычная часть учёбы. Повторите трудные задания, и в следующий раз будет легче." }
}

/** The end of a lesson: Little Ember a little larger, with a few golden sparks around her */
export function CheerFox({ audience = "adult", settings, phone }: { audience?: EmberAudience; settings?: EmberSection; phone?: boolean }) {
  return (
    <div className="relative">
      <Fireflies className="-inset-x-10 -top-4 bottom-6" count={8} />
      <EmberSlot
        section="lesson-complete"
        audience={audience}
        settings={settings}
        phone={phone}
        label="Лисичка Little Ember радуется вместе с вами"
        fallback={<FoxCompanion width={220} label="Лисичка радуется вместе с вами" />}
      />
    </div>
  )
}

/** The supportive phrase under the result (the teacher can switch the phrases off) */
export function CheerPhrase({ correct, total, settings }: { correct: number; total: number; settings?: EmberSection }) {
  const s = useEmberSection("lesson-complete", settings)
  if (s && !s.phrases) return null
  const cheer = cheerFor(correct, total)
  return (
    <div className="mt-4 flex flex-col items-center gap-1">
      <span lang="he" dir="rtl" className="hebrew-text text-h3 font-semibold text-lx-sand">{cheer.he}</span>
      <span className="text-body text-lx-text">{cheer.ru}</span>
      <span className="mt-1 max-w-sm text-small text-lx-muted">{cheer.note}</span>
    </div>
  )
}
