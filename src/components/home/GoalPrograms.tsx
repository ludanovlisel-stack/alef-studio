"use client"

import { useId, useRef, useState } from "react"
import { cn } from "@/lib/utils"

/** Sample programmes for a few typical goals: what a personal plan can be made of. Examples, not promises. */
const GOALS = [
  {
    key: "life",
    label: "Жизнь в Израиле",
    goal: "Свободнее чувствовать себя в магазине, у врача, в банке и с соседями.",
    items: ["Определение текущего уровня", "Бытовая лексика и вежливые фразы", "Разговорные ситуации: магазин, врач, банк, госучреждения", "Чтение вывесок, объявлений и писем", "Грамматика в контексте — по мере надобности", "Повторение сложных тем и корректировка плана"],
  },
  {
    key: "work",
    label: "Работа",
    goal: "Начать свободнее общаться на работе.",
    items: ["Определение текущего уровня", "Рабочая и повседневная лексика вашей сферы", "Разговорные ситуации: созвоны, переписка, собеседование", "Грамматика в контексте", "Индивидуальные задания на ваших рабочих темах", "Повторение сложных тем и корректировка программы по результатам занятий"],
  },
  {
    key: "study",
    label: "Учёба",
    goal: "Понимать лекции и тексты, писать учебные работы.",
    items: ["Определение текущего уровня", "Академическая лексика", "Чтение и разбор учебных текстов", "Письменные задания", "Грамматика, которая встречается в текстах", "Регулярное повторение и проверка прогресса"],
  },
  {
    key: "talk",
    label: "Разговорный иврит",
    goal: "Говорить увереннее и понимать живую речь.",
    items: ["Определение текущего уровня", "Повседневные диалоги", "Расширение словарного запаса", "Разговорные конструкции", "Разговорная практика на каждом уроке", "Карточки и упражнения между занятиями"],
  },
  {
    key: "exam",
    label: "Экзамен YAEL / YAELNET",
    goal: "Подготовиться к экзамену в своём темпе.",
    items: ["Определение текущего уровня", "Разбор всех форматов заданий", "Тренировочные тесты в формате экзамена", "Академическая лексика", "Тексты, вопросы и сочинение", "Работа над ошибками и повторение"],
  },
] as const

export function GoalPrograms() {
  const [active, setActive] = useState(1)
  const base = useId()
  const tabs = useRef<Array<HTMLButtonElement | null>>([])
  const g = GOALS[active]

  function onKey(e: React.KeyboardEvent, i: number) {
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0
    if (!dir) return
    e.preventDefault()
    const next = (i + dir + GOALS.length) % GOALS.length
    setActive(next)
    tabs.current[next]?.focus()
  }

  return (
    <div>
      <p className="text-[13px] text-lx-muted" id={`${base}-hint`}>Выберите цель — покажу, из чего может состоять программа:</p>
      <div role="tablist" aria-describedby={`${base}-hint`} className="mt-3 flex flex-wrap gap-2">
        {GOALS.map((x, i) => (
          <button
            key={x.key}
            ref={(el) => { tabs.current[i] = el }}
            role="tab"
            type="button"
            id={`${base}-tab-${x.key}`}
            aria-selected={i === active}
            aria-controls={`${base}-panel`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              "rounded-full border px-4 py-2 text-[14.5px] transition-colors",
              i === active ? "border-[#E5C38A] bg-[rgba(229,195,138,0.12)] text-lx-text" : "border-[rgba(245,233,213,0.16)] text-lx-muted hover:text-lx-text",
            )}
          >
            {x.label}
          </button>
        ))}
      </div>

      <div id={`${base}-panel`} role="tabpanel" aria-labelledby={`${base}-tab-${g.key}`} className="relative mt-5 overflow-hidden rounded-[22px] border border-[rgba(229,195,138,0.28)] bg-[linear-gradient(160deg,rgba(27,72,64,0.85),rgba(12,42,38,0.9))] p-5 shadow-[0_24px_60px_rgba(5,18,14,0.35)] sm:mt-6 sm:p-8">
        <span aria-hidden="true" className="pointer-events-none absolute -end-16 -top-16 h-56 w-56 rounded-full bg-[radial-gradient(closest-side,rgba(229,195,138,0.2),transparent)]" />
        <p className="text-[12px] font-semibold uppercase tracking-[0.28em] text-[#E5C38A]">Пример программы</p>
        <p className="relative mt-2 font-display text-[24px] leading-snug text-lx-text sm:text-[30px]">Цель: {g.goal.charAt(0).toLowerCase() + g.goal.slice(1)}</p>
        {/* The plan as a path: stations joined by a dotted golden line, ending at the goal */}
        <ol className="relative mt-5 sm:mt-6">
          {g.items.map((it, i) => (
            <li key={it} className="relative flex gap-4 pb-4 text-[15px] text-lx-text last:pb-0">
              {i < g.items.length - 1 && (
                <span aria-hidden="true" className="absolute bottom-0 start-[15px] top-8 border-s border-dashed border-[rgba(229,195,138,0.5)]" />
              )}
              <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[rgba(229,195,138,0.7)] bg-[#123a35] font-display text-[16px] text-[#E5C38A] shadow-[0_0_14px_rgba(229,195,138,0.18)]">{i + 1}</span>
              <span className="pt-1 leading-6">{it}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[13px] leading-relaxed text-lx-muted">
          Это пример, а не готовый курс и не обещание результата. Настоящий план составляется после пробного занятия и меняется по ходу обучения.
        </p>
      </div>
    </div>
  )
}
