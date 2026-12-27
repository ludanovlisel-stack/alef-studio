"use client"

import { useContext, useState } from "react"
import { cn } from "@/lib/utils"
import { stableShuffle } from "@/lib/shuffle"
import type { Say, SayBoth, ShopPlay } from "@/lib/kids-play"
import { chime } from "../sound"
import { Art, choiceTone, Cover, Finish, paperBtn, Phrase, PlayContext, PlayFrame, sandBtn, Who } from "./shared"

const forChild = (p: SayBoth, girl: boolean): Say => (girl && p.heF ? { he: p.heF, translit: p.translitF || p.translit, ru: p.ru } : p)
const same = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|")

const STALL = {
  scene: "shop", intro: "Сначала ты продавец: пойми покупателей и собери им покупки. Потом поменяемся: покупать будешь ты.", open: "Открыть лавку",
  swap: "Теперь ты покупатель", who: "Продавец", go: "Пойти за покупками", closed: "Лавка закрывается", count: "Покупателей", task: "Положи в корзину то, что просят, и отдай.",
  other: "Покупатель просил другое. Послушай ещё раз.", list: "Твой список", bag: "🧺", empty: "Корзина пустая", give: "Отдать", next: "Следующий покупатель", last: "Все покупатели ушли",
} as const
const CAFE: Record<keyof typeof STALL, string> & { scene: "kitchen" } = {
  scene: "kitchen", intro: "Сначала ты официант: пойми заказ и принеси его гостям. Потом поменяемся: заказывать будешь ты.", open: "Открыть кафе",
  swap: "Теперь ты гость", who: "Официант", go: "Сесть за столик", closed: "Кафе закрывается", count: "Гостей", task: "Поставь на поднос то, что заказали, и отнеси.",
  other: "Гость заказал другое. Послушай ещё раз.", list: "Твой заказ", bag: "🍽️", empty: "Поднос пустой", give: "Отнести", next: "Следующий гость", last: "Все гости ушли",
}

/** A shop or a café: first the child sells and has to understand the customers, then buys and has to be understood */
export function Shop({ play }: { play: ShopPlay }) {
  const [girl, setGirl] = useState(false)
  const [at, setAt] = useState(-1)
  const [bag, setBag] = useState<string[]>([])
  const [given, setGiven] = useState(false)
  const [note, setNote] = useState("")
  const t = play.art === "cafe" ? CAFE : STALL
  const sells = play.customers.length
  const total = sells + play.lists.length
  const customer = play.customers[at]
  const list = play.lists[at - sells - 1] // one screen between the halves: the roles change
  const good = (he: string) => play.goods.find((g) => g.he === he)

  function go(n: number) { setAt(n); setBag([]); setGiven(false); setNote(""); window.scrollTo({ top: 0 }) }
  const wanted = customer?.order ?? list ?? []
  function give() {
    window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }) // on a phone the customer is above the counter
    if (same(bag, wanted)) { chime(true); setGiven(true); setNote("") }
    else {
      chime(false)
      setBag(bag.filter((he) => wanted.includes(he)))
      setNote(customer ? t.other : "Это не то, что в списке. Скажи ещё раз, а продавец послушает.")
    }
  }

  if (at < 0) return (
    <PlayFrame scene={t.scene} title={play.title} progress={null}>
      <Cover kind="Ролевая игра" title={play.title} text={t.intro} art={<Art name={play.art} className="h-52 sm:h-64" />}>
        <Who girl={girl} onChange={setGirl} />
        <button type="button" className={cn(sandBtn, "w-full")} onClick={() => go(0)}>{t.open}</button>
      </Cover>
    </PlayFrame>
  )
  if (at === sells) return (
    <PlayFrame scene={t.scene} title={play.title} progress={sells / total}>
      <Cover kind="Меняемся ролями" title={t.swap} text={`Говори, что тебе нужно. ${t.who} — твой учитель или кто-то из взрослых — нажимает только на то, что услышал.`} art={<span className="text-[110px] leading-none" aria-hidden="true">{girl ? "👧" : "👦"}</span>}>
        <button type="button" className={sandBtn} onClick={() => go(at + 1)}>{t.go}</button>
      </Cover>
    </PlayFrame>
  )
  if (!customer && !list) return (
    <PlayFrame scene={t.scene} title={play.title} progress={1}>
      <Finish title={t.closed} text={`${t.count}: ${sells}. Все ушли довольные, и ты ${play.art === "cafe" ? (girl ? "заказала всё сама" : "заказал всё сам") : girl ? "купила всё сама" : "купил всё сам"}!`} onAgain={() => go(-1)}>
        <p className="mt-4 text-[44px] leading-tight" aria-hidden="true">{play.goods.map((g) => g.emoji).join(" ")}</p>
      </Finish>
    </PlayFrame>
  )

  return (
    <PlayFrame scene={t.scene} title={play.title} progress={(customer ? at : at - 1) / total}>
      <div className="grid flex-1 items-center gap-5 lg:grid-cols-2">
        <section key={at} className="lx-play-paper kids-pop rounded-[28px] p-5 sm:p-7">
          {customer && (
            <>
              <div className="flex items-start gap-4">
                <span className="lx-play-in text-[72px] leading-none sm:text-[92px]" aria-hidden="true">{customer.emoji}</span>
                <div className="min-w-0"><p className="text-[15px] font-semibold text-[#8a4b12]">{customer.name}</p><Phrase key={String(given)} say={given ? customer.thanks : customer.line} /></div>
              </div>
              {given
                ? <Replies key={`r${at}`} items={customer.replies} onDone={() => go(at + 1)} next={at + 1 === sells ? t.last : t.next} />
                : <p className="mt-4 rounded-2xl bg-[#f6e3c3] px-4 py-3 text-[18px] font-semibold">{t.task}</p>}
            </>
          )}
          {list && (
            <>
              <h2 className="font-display text-[26px] leading-tight">{t.list}</h2>
              <ul className="mt-3 flex flex-wrap gap-3">{list.map((he) => <li key={he} className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#dcecf8] text-[46px]" aria-label={good(he)?.ru}>{good(he)?.emoji}</li>)}</ul>
              {given
                ? <button type="button" className={cn(sandBtn, "mt-6 w-full")} onClick={() => go(at + 1)}>Спасибо, дальше</button>
                : <div className="mt-5"><p className="text-[18px] font-semibold">Начни так:</p><Phrase say={forChild(play.want, girl)} big />
                    <details className="mt-2"><summary className="min-h-11 cursor-pointer py-2 text-body font-semibold text-[#0c4a75] underline underline-offset-4">Что ещё можно сказать</summary><ul className="space-y-2">{play.phrases.map((p) => <li key={p.he}><Phrase say={forChild(p, girl)} /></li>)}</ul></details></div>}
            </>
          )}
          {note && <p className="mt-4 text-[17px] font-semibold text-[#a3341f]" role="status">{note}</p>}
        </section>

        <section className={cn("rounded-[28px]", given && "pointer-events-none opacity-60")} aria-label="Прилавок">
          <div className="lx-play-counter grid gap-2 rounded-[28px] p-3 sm:gap-3 sm:p-4" style={{ gridTemplateColumns: `repeat(${play.goods.length > 8 ? 5 : 4}, minmax(0, 1fr))` }}>
            {play.goods.map((g) => {
              const picked = bag.includes(g.he)
              return (
                <button key={g.he} type="button" disabled={given} aria-pressed={picked} aria-label={g.ru} onClick={() => { setNote(""); setBag(picked ? bag.filter((x) => x !== g.he) : [...bag, g.he]) }}
                  className={cn("ds-press flex flex-col items-center rounded-2xl border-4 bg-[#fff8ea] py-2 text-[#2b1d12]", picked ? "border-[#1f8a4c] opacity-55" : "border-transparent")}>
                  <span className="text-[38px] leading-tight sm:text-[44px]" aria-hidden="true">{g.emoji}</span>
                  {/* the seller of the second half is an adult who listens: the names would only prompt the child */}
                  {customer && <span className="font-hebrew text-[16px] font-semibold sm:text-[18px]" lang="he" dir="rtl">{g.he}</span>}
                </button>
              )
            })}
          </div>
          <div className="lx-play-paper mt-3 flex min-h-20 items-center gap-3 rounded-[24px] px-4 py-3">
            <span className="text-[36px]" aria-hidden="true">{t.bag}</span>
            <span className="min-w-0 flex-1 text-[34px] leading-tight" aria-label={`В корзине: ${bag.map((he) => good(he)?.ru).join(", ") || "пусто"}`}>{bag.map((he) => good(he)?.emoji).join(" ") || <span className="text-body">{t.empty}</span>}</span>
            <button type="button" disabled={!bag.length || given} onClick={give} className={cn(paperBtn, "lx-btn-sand disabled:opacity-50")}>{t.give}</button>
          </div>
        </section>
      </div>
    </PlayFrame>
  )
}

function Replies({ items, onDone, next }: { items: ShopPlay["customers"][number]["replies"]; onDone: () => void; next: string }) {
  const { older } = useContext(PlayContext)
  const [mixed] = useState(() => stableShuffle(items))
  const [wrong, setWrong] = useState<string[]>([])
  const [right, setRight] = useState(false)
  return (
    <div className="mt-5">
      <p className="text-[18px] font-semibold">{right ? "Скажи это вслух!" : "Что ты ответишь?"}</p>
      <div className="mt-3 space-y-3">
        {mixed.map((r) => (
          <button key={r.he} type="button" disabled={right} onClick={() => { if (r.correct) { setRight(true); chime(true) } else { setWrong([...wrong, r.he]); chime(false) } }}
            className={cn("ds-press flex min-h-14 w-full flex-col items-center justify-center rounded-2xl border-4 bg-[#dcecf8] px-4 py-1.5", choiceTone(right && r.correct ? "right" : wrong.includes(r.he) ? "wrong" : null))}>
            <span dir="rtl" lang="he" className="font-hebrew text-[26px] font-semibold">{r.he}</span>
            {!older && <span className="text-body italic text-[#5b4634]">{r.translit}</span>}
            {(wrong.includes(r.he) || (right && r.correct)) && <span className="text-body">{r.ru}</span>}
          </button>
        ))}
      </div>
      {right && <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={onDone}>{next}</button>}
    </div>
  )
}
