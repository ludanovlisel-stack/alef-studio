"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import type { SaladPlay } from "@/lib/kids-play"
import type { KidsWord } from "@/lib/kids"
import { chime } from "../sound"
import { Cover, Finish, paperBtn, Phrase, PlayFrame, sandBtn } from "./shared"

const OWN = 3

function Bowl({ items, hidden = false }: { items: KidsWord[]; hidden?: boolean }) {
  return (
    <div className="mx-auto w-full max-w-sm" role="img" aria-label={hidden ? "Миска накрыта" : `В миске: ${items.map((w) => w.ru).join(", ") || "пусто"}`}>
      <div className="flex min-h-20 items-end justify-center" aria-hidden="true">
        {hidden ? <span className="lx-play-lid" /> : items.map((w, i) => <span key={w.he} className="kids-pop -mx-1 -mb-3 text-[52px] leading-none sm:text-[60px]" style={{ rotate: `${(i % 2 ? 1 : -1) * 9}deg` }}>{w.emoji}</span>)}
      </div>
      <div className="lx-play-bowl relative h-24 w-full sm:h-28" aria-hidden="true" />
    </div>
  )
}

/** A fruit salad: the cook names the fruit, the child puts them in the same order, then tells by heart what is inside */
export function Salad({ play }: { play: SaladPlay }) {
  const [at, setAt] = useState(-1)
  const [bowl, setBowl] = useState<string[]>([])
  const [wrong, setWrong] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const total = play.orders.length + 1
  const word = (he: string) => play.words.find((w) => w.he === he)!
  const own = at === play.orders.length
  const need = play.orders[at]?.order ?? []
  const full = own ? bowl.length === OWN : bowl.length === need.length
  const recall = full && !own && need.length > 1 && !open // the bowl is covered until everything is named

  function go(n: number) { setAt(n); setBowl([]); setWrong(null); setOpen(false); window.scrollTo({ top: 0 }) }
  function put(he: string) {
    if (full) return
    if (own || need[bowl.length] === he) {
      chime(true); setWrong(null); setBowl([...bowl, he])
      window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
    } else { chime(false); setWrong(he) }
  }

  if (at < 0) return (
    <PlayFrame scene="kitchen" title={play.title} progress={null}>
      <Cover kind="Игра на память" title={play.title} text={play.intro} art={<span className="text-[120px] leading-none" aria-hidden="true">👨‍🍳</span>}>
        <button type="button" className={sandBtn} onClick={() => go(0)}>На кухню</button>
      </Cover>
    </PlayFrame>
  )
  if (at >= total) return (
    <PlayFrame scene="kitchen" title={play.title} progress={1}>
      <Finish title="Салат готов" text="Повар доволен: все фрукты названы, и в кафе теперь есть твой рецепт." onAgain={() => go(-1)}>
        <p className="mt-4 text-balance text-[40px] leading-tight" aria-hidden="true">{play.words.map((w) => w.emoji).join(" ")}</p>
        {play.end && <div className="mt-4"><Phrase say={play.end} big center auto /></div>}
      </Finish>
    </PlayFrame>
  )
  return (
    <PlayFrame scene="kitchen" title={play.title} progress={at / total}>
      <div className="grid flex-1 content-start items-center gap-4 lg:grid-cols-2 lg:content-center">
        <section key={at} className="lx-play-paper kids-pop rounded-[28px] p-4 sm:p-6">
          <div className="flex items-start gap-4">
            <span className="text-[60px] leading-none sm:text-[76px]" aria-hidden="true">👨‍🍳</span>
            <div className="min-w-0 flex-1">
              {own
                ? <p className="text-[19px] font-semibold">{full ? "Расскажи повару, что в твоём салате!" : `Придумай свой салат. Возьми ${OWN} фрукта и каждый назови.`}</p>
                : recall
                  ? <p className="text-[19px] font-semibold">Миску накрыли! Назови на иврите всё, что внутри, по порядку.</p>
                  : <><p className="text-[17px] font-semibold text-[#8a4b12]">{full ? "Правильно!" : need.length > 1 ? "Слушай и клади по порядку" : "Слушай и клади в миску"}</p><Phrase say={play.orders[at].line} auto translation={full ? "shown" : "none"} /></>}
            </div>
          </div>
          <div className="mt-2"><Bowl items={bowl.map(word)} hidden={recall} /></div>
          {own && full && <ul className="mt-4 space-y-1">{bowl.map((he) => <li key={he}><Phrase say={word(he)} translation="none" /></li>)}</ul>}
          {wrong && <p className="mt-4 text-[17px] font-semibold text-[#a3341f]" role="status">Это {word(wrong).ru}. Послушай ещё раз, что сейчас нужно.</p>}
          {recall && <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={() => setOpen(true)}>Назвали! Открыть миску</button>}
          {full && !recall && <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={() => go(at + 1)}>{own ? "Подать на стол" : "Следующий салат"}</button>}
          {!full && bowl.length > 0 && own && <button type="button" className={cn(paperBtn, "mt-4 border-2 border-[#d9b98a]")} onClick={() => setBowl(bowl.slice(0, -1))}>Вынуть последний</button>}
        </section>
        <section aria-label="Фрукты" className={cn("lx-play-counter grid grid-cols-5 gap-2 rounded-[28px] p-3 sm:gap-3 sm:p-4", full && "pointer-events-none opacity-60")}>
          {play.words.map((w) => (
            <button key={w.he} type="button" disabled={full || bowl.includes(w.he)} aria-label={w.ru} onClick={() => put(w.he)}
              className={cn("ds-press flex min-h-16 items-center justify-center rounded-2xl border-4 bg-[#fff8ea] text-[36px] leading-none sm:min-h-24 sm:text-[50px]", bowl.includes(w.he) && !recall && "opacity-25", wrong === w.he ? "kids-shake border-[#c2503c]" : "border-transparent")}>
              {w.emoji}
            </button>
          ))}
        </section>
      </div>
    </PlayFrame>
  )
}
