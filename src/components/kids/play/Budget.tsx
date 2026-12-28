"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { lowest, type BudgetPlay } from "@/lib/mission-play"
import { chime } from "../sound"
import { Choices, paper, Slip, Speaker, Task, useGain, Words } from "./mission"
import { Art, Cover, Finish, Phrase, PlayFrame, sandBtn } from "./shared"

/** Two sellers, a list and a purse: the prices are only heard, the sum has to come out */
export function Budget({ play }: { play: BudgetPlay }) {
  const last = play.sellers.length + 1
  const [at, setAt] = useState(-2) // -2 cover, -1 words, 0 the list, then the sellers, then the choice, then the end
  const [asked, setAsked] = useState(false)
  const [item, setItem] = useState<number | null>(null)
  const [tags, setTags] = useState<Record<string, number>>({}) // prices the child has understood, by seller and thing
  const [wrong, setWrong] = useState<number[]>([])
  const [from, setFrom] = useState<Record<number, number>>({}) // which seller each thing is bought from
  const [deal, setDeal] = useState<"no" | "ask" | "done">("no")
  const [slip, setSlip] = useState("")
  const [clean, setClean] = useState(true)
  const gain = useGain()
  const k = at - 1, seller = play.sellers[k]
  const pic = (he: string) => play.words.find((w) => w.he === he)
  const price = (s: number, i: number) => (deal === "done" && s === play.deal.seller && i === play.deal.item ? play.deal.price : play.sellers[s].offers[i].price)
  const sum = Object.entries(from).reduce((n, [i, s]) => n + price(s, Number(i)), 0)

  function go(n: number) { setAt(n); setAsked(false); setItem(null); setWrong([]); setSlip(""); setClean(true); window.scrollTo({ top: 0 }) }
  function restart() { setTags({}); setFrom({}); setDeal("no"); go(-2) }
  function guess(n: number) {
    if (item === null) return
    if (n === seller.offers[item].price) { chime(true); gain(!wrong.length); setTags({ ...tags, [`${k}-${item}`]: n }); setWrong([]) } else { chime(false); setWrong([...wrong, n]) }
  }
  function pay() {
    if (sum <= play.budget) { chime(true); gain(clean); go(last + 1); return }
    chime(false)
    const cheapest = play.list.every((_, i) => price(from[i], i) <= lowest(play, i))
    if (cheapest) { setDeal("ask"); setSlip(""); window.scrollTo({ top: 0 }) } else { setClean(false); setSlip(`Не хватает: нужно ${sum}, а у тебя ${play.budget}. Где-то можно купить дешевле.`) }
  }

  if (at === -2) return (
    <PlayFrame scene="shop" title={play.title} progress={null}>
      <Cover kind="Покупки на рынке" title={play.title} text={play.intro} art={<Art name="market" className="h-48 sm:h-60" />}><button type="button" className={sandBtn} onClick={() => go(-1)}>Пойти на рынок</button></Cover>
    </PlayFrame>
  )
  if (at === -1) return <PlayFrame scene="shop" title={play.title} progress={0}><Words words={play.words} go="Открыть список бабушки" onNext={() => go(0)} /></PlayFrame>
  if (at > last) return (
    <PlayFrame scene="shop" title={play.title} progress={1}>
      <Finish title={`Потрачено ${sum} из ${play.budget}`} text={play.end.ru} onAgain={restart}>
        <p className="mt-4 text-[44px] leading-tight" aria-hidden="true">🧺 {play.list.map((x) => pic(x.word)?.emoji).join(" ")}</p>
        <div className="mt-2 flex justify-center"><Phrase say={play.end.line} center auto /></div>
      </Finish>
    </PlayFrame>
  )
  if (at === 0) return (
    <PlayFrame scene="shop" title={play.title} progress={0.05}>
      <section className={cn(paper, "mx-auto my-auto w-full max-w-2xl")}>
        <h2 className="font-display text-[28px] leading-tight">Список бабушки</h2>
        <ul className="mt-4 divide-y-2 divide-dashed divide-[#e3cfae]">
          {play.list.map((x) => <li key={x.word} className="flex items-center gap-4 py-2"><span className="w-12 text-[38px]" aria-hidden="true">{pic(x.word)?.emoji}</span><Phrase say={x.line} /></li>)}
        </ul>
        <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={() => go(1)}>Узнать цены</button>
      </section>
    </PlayFrame>
  )

  if (seller) {
    const known = (i: number) => tags[`${k}-${i}`], all = play.list.every((_, i) => known(i))
    return (
      <PlayFrame scene="shop" title={play.title} progress={(0.4 + k) / last}>
        <div className="grid flex-1 items-center gap-5 lg:grid-cols-2">
          <section key={at} className={paper} aria-live="polite">
            <Speaker name={seller.name} emoji={seller.emoji}><Phrase key={item ?? "h"} say={item === null ? seller.hello : seller.offers[item].line} auto translation={item === null || known(item) ? "ask" : "none"} /></Speaker>
            {!asked && <Choices ask="Как узнать цену?" items={seller.questions} onRight={() => setAsked(true)} />}
            {asked && item === null && <Task>Нажми на товар и узнай, сколько он стоит</Task>}
            {asked && item !== null && !known(item) && (
              <>
                <p className="mt-4 text-[19px] font-semibold">Какую цену назвал продавец?</p>
                <div className="mt-3 grid grid-cols-5 gap-2">
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <button key={n} type="button" disabled={wrong.includes(n)} onClick={() => guess(n)} className={cn("ds-press h-14 rounded-2xl bg-[#dcecf8] text-[24px] font-semibold", wrong.includes(n) && "kids-shake opacity-45")}>{n}</button>)}
                </div>
              </>
            )}
            {all
              ? <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={() => go(at + 1)}>{at + 1 < last ? "К другому продавцу" : "Выбрать, где покупать"}</button>
              : item !== null && known(item) && <Task>Верно, {known(item)} ₪. Выбери следующий товар</Task>}
          </section>
          <ul className="lx-play-counter grid grid-cols-3 gap-2 rounded-[28px] p-3 sm:gap-3 sm:p-4" aria-label="Прилавок">
            {play.list.map((x, i) => (
              <li key={x.word}>
                <button type="button" disabled={!asked || !!known(i)} aria-pressed={item === i} aria-label={`${pic(x.word)?.ru}${known(i) ? `: ${known(i)} шекелей` : ""}`} onClick={() => { setItem(i); setWrong([]) }}
                  className={cn("flex w-full flex-col items-center rounded-2xl border-4 bg-[#fff8ea] py-2 text-[#2b1d12]", item === i ? "border-[#e2ad6c]" : "border-transparent", asked && !known(i) && "ds-press", !asked && "opacity-60")}>
                  <span className="text-[42px] leading-tight" aria-hidden="true">{pic(x.word)?.emoji}</span>
                  <span className={cn("mt-1 rounded-full px-3 text-[18px] font-semibold", known(i) ? "bg-[#d9f5e2]" : "bg-[#f6e3c3]")}>{known(i) ? `${known(i)} ₪` : "?"}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </PlayFrame>
    )
  }

  const boss = play.sellers[play.deal.seller]
  return (
    <PlayFrame scene="shop" title={play.title} progress={(last - 0.4) / last}>
      <section className={cn(paper, "mx-auto my-auto w-full max-w-3xl")}>
        {deal === "ask" ? (
          <>
            <h2 className="font-display text-[28px] leading-tight">Дешевле уже не найти</h2>
            <p className="mt-1 text-[18px]">Нужно {sum} ₪, а у тебя {play.budget}. На рынке принято торговаться!</p>
            <div className="mt-4"><Speaker name={boss.name} emoji={boss.emoji}><p className="text-[40px] leading-tight" aria-hidden="true">{pic(play.list[play.deal.item].word)?.emoji} {boss.offers[play.deal.item].price} ₪</p></Speaker></div>
            <Choices ask="Что ты скажешь?" items={play.deal.questions} onRight={() => { setDeal("done"); window.scrollTo({ top: 0 }) }} />
          </>
        ) : (
          <>
            <h2 className="font-display text-[28px] leading-tight">У кого что купить?</h2>
            {deal === "done" && <div className="mt-3 rounded-2xl bg-[#d9f5e2] p-3"><Speaker name={boss.name} emoji={boss.emoji}><Phrase say={play.deal.line} auto /></Speaker></div>}
            <ul className="mt-4 space-y-2">
              {play.list.map((x, i) => (
                <li key={x.word} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-[#f6e3c3] px-3 py-2">
                  <span className="text-[34px]" aria-hidden="true">{pic(x.word)?.emoji}</span>
                  <span lang="he" dir="rtl" className="min-w-0 flex-1 font-hebrew text-[22px] font-semibold sm:text-[26px]">{x.line.he}</span>
                  <span className="flex gap-2 max-sm:w-full">
                    {play.sellers.map((s, j) => (
                      <button key={s.name} type="button" aria-pressed={from[i] === j} aria-label={`${pic(x.word)?.ru} у продавца ${s.name}: ${price(j, i)} шекелей`} onClick={() => { setFrom({ ...from, [i]: j }); setSlip("") }}
                        className={cn("ds-press flex min-h-14 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full border-4 bg-[#fffdf7] px-4 text-[19px] font-semibold sm:min-w-[116px]", from[i] === j ? "border-[#1f8a4c]" : "border-transparent")}><span className="text-[28px] leading-none" aria-hidden="true">{s.emoji}</span>{price(j, i)} ₪</button>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-center gap-1" role="img" aria-label={`Потратим ${sum} из ${play.budget} шекелей`}>
              {Array.from({ length: Math.max(play.budget, sum) }, (_, i) => <span key={i} className={cn("h-5 w-5 rounded-full border-2", i >= play.budget ? "border-[#a3341f] bg-[#e98a76]" : i < sum ? "border-[#a86f17] bg-[#f0b93a]" : "border-[#c9b48c]")} />)}
              <span className={cn("ms-2 text-[20px] font-semibold", sum > play.budget && "text-[#a3341f]")}>{sum} из {play.budget} ₪</span>
            </div>
            <Slip>{slip}</Slip>
            <button type="button" disabled={Object.keys(from).length < play.list.length} className={cn(sandBtn, "mt-4 w-full disabled:opacity-50")} onClick={pay}>Заплатить</button>
          </>
        )}
      </section>
    </PlayFrame>
  )
}
