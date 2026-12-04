import Link from "next/link"
import { Plus } from "lucide-react"
import { cn } from "@/lib/utils"

const ADD_KINDS = [
  { href: "/teacher/kids/new", emoji: "🐶", title: "Урок с картинками и словами", bg: "bg-amber-100",
    hint: "Как «Зверята»: 10 слов с картинками, игры и фразы для читающих детей. ИИ сделает всё по теме." },
  { href: "/teacher/kids/new?kind=letters", emoji: "🔤", title: "Урок с буквами", bg: "bg-emerald-100",
    hint: "Как «Буквы א ב ג ד»: выберите 3–4 буквы — игры с ними соберутся сами." },
  { href: "/teacher/kids/missions/new", emoji: "🧭", title: "Миссия для 9–12 лет", bg: "bg-sky-100",
    hint: "Как «Встреча в аэропорту»: комикс с Ноамом и Майей, диалог, правило дня. ИИ напишет всю миссию." },
  { href: "/teacher/kids/school/new", emoji: "📘", title: "Урок по школьной программе", bg: "bg-violet-100",
    hint: "Для класса א–יב или для багрута: выберите тему программы, ИИ напишет объяснение, задания и текст с вопросами." },
]

/** The four kinds of new kids lessons, shown at the top of the kids page */
export function KidsAddSection() {
  return (
    <section className="mt-6 rounded-[24px] border-2 border-ink/80 p-5" aria-labelledby="kids-add">
      <h2 id="kids-add" className="flex items-center gap-2 text-[20px] font-normal tracking-[-0.03em] text-ink">
        <Plus className="h-5 w-5" /> Добавить новый детский урок
      </h2>
      <p className="mt-1 text-sm text-ink-2">
        Выберите, какой урок сделать. В уроке со словами и в миссии ИИ может подготовить всё по теме — вы только проверяете иврит и сохраняете.
        Или нажмите «Копия» рядом с готовым уроком ниже и поменяйте в копии слова.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {ADD_KINDS.map((k) => (
          <Link key={k.href} href={k.href} className={cn("ds-press flex flex-col gap-1 rounded-[20px] p-4 hover:brightness-95", k.bg)}>
            <span className="text-[30px] leading-none">{k.emoji}</span>
            <span className="mt-1 text-[15px] font-medium text-ink">{k.title}</span>
            <span className="text-xs text-ink-2">{k.hint}</span>
            <span className="mt-2 inline-flex h-9 w-fit items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-white"><Plus className="h-4 w-4" /> Создать</span>
          </Link>
        ))}
      </div>
    </section>
  )
}
