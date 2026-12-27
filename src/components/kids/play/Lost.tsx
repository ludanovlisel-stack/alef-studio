"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import type { LostPlay } from "@/lib/kids-play"
import { chime } from "../sound"
import { Art, Cover, Finish, Phrase, PlayFrame, sandBtn } from "./shared"

const MINE = 3

/** A lost-and-found office: children tell what they lost, the player gives it back; then the player has lost something */
export function Lost({ play }: { play: LostPlay }) {
  const [at, setAt] = useState(-1)
  const [given, setGiven] = useState(false)
  const [wrong, setWrong] = useState<string | null>(null)
  const kids = play.kids.length
  const mine = play.words.filter((w) => !play.kids.some((k) => k.lost === w.he)).slice(0, MINE)
  const total = kids + mine.length
  const word = (he: string) => play.words.find((w) => w.he === he)
  const kid = play.kids[at], my = mine[at - kids - 1] // a screen between: the roles change
  const target = kid?.lost ?? my?.he
  const taken = [...play.kids.slice(0, given ? at + 1 : Math.max(at, 0)).map((k) => k.lost), ...mine.slice(0, Math.max(0, at - kids - 1 + (given ? 1 : 0))).map((w) => w.he)]

  function go(n: number) { setAt(n); setGiven(false); setWrong(null); window.scrollTo({ top: 0 }) }
  function give(he: string) {
    window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
    if (he === target) { chime(true); setGiven(true); setWrong(null) } else { chime(false); setWrong(he) }
  }

  if (at < 0) return (
    <PlayFrame scene="office" title={play.title} progress={null}>
      <Cover kind="Слушай и находи" title={play.title} text={play.intro} art={<Art name="friends" className="h-44 sm:h-60" />}>
        <button type="button" className={sandBtn} onClick={() => go(0)}>Открыть бюро</button>
      </Cover>
    </PlayFrame>
  )
  if (at === kids) return (
    <PlayFrame scene="office" title={play.title} progress={kids / total}>
      <Cover kind="Меняемся ролями" title="Теперь пропала твоя игрушка" text="Скажи на иврите, что ты ищешь. Взрослый рядом нажимает на полке то, что услышал." art={<span className="text-[110px] leading-none" aria-hidden="true">🔎</span>}>
        <button type="button" className={sandBtn} onClick={() => go(at + 1)}>Искать</button>
      </Cover>
    </PlayFrame>
  )
  if (at > total) return (
    <PlayFrame scene="office" title={play.title} progress={1}>
      <Finish title="Всё нашлось" text="Каждая игрушка вернулась домой. Бюро закрывается до завтра." onAgain={() => go(-1)}>
        <p className="mt-4 text-balance text-[40px] leading-tight" aria-hidden="true">{play.words.map((w) => w.emoji).join(" ")}</p>
        {play.end && <div className="mt-4"><Phrase say={play.end} big center auto /></div>}
      </Finish>
    </PlayFrame>
  )
  return (
    <PlayFrame scene="office" title={play.title} progress={(kid ? at : at - 1) / total}>
      <div className="grid flex-1 content-start items-center gap-4 lg:grid-cols-2 lg:content-center">
        <section key={at} className="lx-play-paper kids-pop rounded-[28px] p-5 sm:p-7">
          {kid && (
            <div className="flex items-start gap-4">
              <span className="lx-play-in relative shrink-0 text-[72px] leading-none sm:text-[92px]" aria-hidden="true">{kid.emoji}<span key={String(given)} className="kids-pop absolute -bottom-2 -end-2 text-[34px] sm:text-[42px]">{given ? word(kid.lost)?.emoji : "💧"}</span></span>
              <div className="min-w-0"><p className="text-[16px] font-semibold text-[#8a4b12]">{kid.name}</p><Phrase say={kid.line} auto translation={given ? "shown" : "none"} /></div>
            </div>
          )}
          {my && (
            <div className="text-center">
              <p className="text-[18px] font-semibold">{given ? "Нашлось! Вот как это звучит:" : "Пропало вот это. Как сказать?"}</p>
              <p className="mt-2 text-[90px] leading-none" role="img" aria-label={my.ru}>{my.emoji}</p>
              {given && <div className="mt-3"><Phrase say={my} big center auto translation="shown" /></div>}
            </div>
          )}
          {given
            ? <>{kid && <p className="mt-4 rounded-2xl bg-[#f6e3c3] px-4 py-3 text-[18px] font-semibold">Отдай игрушку и назови её: <span className="font-hebrew text-[24px]" lang="he" dir="rtl">{kid.lost}</span></p>}
                <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={() => go(at + 1)}>{at + 1 === kids || at === total ? "Все довольны" : "Следующий"}</button></>
            : kid && <p className="mt-4 rounded-2xl bg-[#f6e3c3] px-4 py-3 text-[18px] font-semibold">Что нужно вернуть? Найди на полке.</p>}
          {wrong && <p className="mt-4 text-[17px] font-semibold text-[#a3341f]" role="status">{kid?.here === wrong ? `Это как раз есть: ${word(wrong)?.ru}. Послушай, чего нет.` : `Это ${word(wrong)?.ru}. ${kid ? "Послушай" : "Скажи"} ещё раз.`}</p>}
        </section>
        <section aria-label="Полка находок" className={cn("lx-play-counter grid grid-cols-5 gap-x-2 gap-y-3 rounded-[28px] p-3 sm:gap-x-3 sm:p-5", given && "pointer-events-none opacity-60")}>
          {play.words.map((w) => {
            const gone = taken.includes(w.he)
            return (
              <button key={w.he} type="button" disabled={given || gone} aria-label={w.ru} onClick={() => give(w.he)}
                className={cn("ds-press flex min-h-16 items-end justify-center rounded-t-2xl border-b-[7px] border-[#5f3514] bg-[#f3dcb6] pb-1.5 text-[36px] leading-none sm:min-h-28 sm:text-[54px]", wrong === w.he && "kids-shake bg-[#f6c4b5]")}>
                <span className={cn(gone && "invisible")} aria-hidden="true">{w.emoji}</span>
              </button>
            )
          })}
        </section>
      </div>
    </PlayFrame>
  )
}
