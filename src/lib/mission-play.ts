// The missions of Noam and Maya (9–12), each a game of its own: whose suitcase is it, a taxi navigator, shopping on
// a budget, a story with choices, a quest through the school and grandma's house. What is where, the routes and the
// prices are data that a program can check (missionProblem); only the lines are written by a person or a model.
import type { KidsWord } from "@/lib/kids"
import type { PlayArt, PlayField, PlayRow, PlaySection, Say } from "@/lib/kids-play"

export type Choice = Say & { correct: boolean }
interface Mission { title: string; /** The teller on the first screen, in Russian */ intro: string; words: KidsWord[] }
interface Ending { ru: string; line: Say }

/* ---------- The airport: passengers tell what their suitcase looks like and what is in it ---------- */

export const BAG_COLORS = { red: ["#d8432f", "красный"], blue: ["#2567c9", "синий"], green: ["#2f8a4a", "зелёный"], yellow: ["#e9b51f", "жёлтый"] } as const
export type BagColor = keyof typeof BAG_COLORS
export interface Bag { id: string; color: BagColor; big: boolean; /** Hebrew words */ things: string[] }
export interface BagFacts { color?: BagColor; big?: boolean; has?: string; not?: string }
export interface Owner { name: string; emoji: string; bag: string; hello: Say; look: Say; lookFacts: BagFacts; questions: Choice[]; inside: Say; insideFacts: BagFacts; thanks: Say }
export interface LuggagePlay extends Mission { kind: "luggage"; bags: Bag[]; owners: Owner[]; end: Ending }

export const bagFits = (b: Bag, f: BagFacts) =>
  (f.color === undefined || b.color === f.color) && (f.big === undefined || b.big === f.big) && (!f.has || b.things.includes(f.has)) && (!f.not || !b.things.includes(f.not))

/* ---------- The taxi: a grid of streets, orders are relative to where the car looks ---------- */

export const TURNS = ["straight", "right", "left"] as const
export type Turn = (typeof TURNS)[number]
export type Spot = [x: number, y: number]
export interface Car { at: Spot; /** Quarter turns from north, may grow past 4 so that the car never spins back */ dir: number }
export interface Ride {
  name: string; emoji: string; from: Spot; dir: number
  /** Hebrew word of the place */
  to: string
  /** The passenger dictates the way; null — names the place, and the way is the child's */
  route: Turn[] | null
  line: Say; arrive: Say
}
export interface NavigatorPlay extends Mission { kind: "navigator"; size: number; places: Array<{ word: string; at: Spot }>; works: Spot[]; turns: Record<Turn, Say>; rides: Ride[]; end: Ending }

const same = (a: Spot, b: Spot) => a[0] === b[0] && a[1] === b[1]
/** Turns at the crossing and drives one block; null — a road under repair, the edge of the town or somebody else's stop */
export function drive(p: NavigatorPlay, ride: Ride, car: Car, turn: Turn): Car | null {
  const dir = car.dir + { straight: 0, right: 1, left: -1 }[turn], side = ((dir % 4) + 4) % 4
  const at: Spot = [car.at[0] + [0, 1, 0, -1][side], car.at[1] + [-1, 0, 1, 0][side]]
  if (at.some((v) => v < 0 || v >= p.size) || p.works.some((w) => same(w, at))) return null
  if (p.places.some((x) => same(x.at, at) && x.word !== ride.to)) return null
  return { at, dir }
}
export const arrived = (p: NavigatorPlay, ride: Ride, car: Car) => p.places.some((x) => x.word === ride.to && same(x.at, car.at))
function reachable(p: NavigatorPlay, ride: Ride) {
  const queue: Car[] = [{ at: ride.from, dir: ride.dir }], seen = new Set<string>()
  for (const car of queue) {
    if (arrived(p, ride, car)) return true
    const key = `${car.at}|${((car.dir % 4) + 4) % 4}`
    if (seen.has(key)) continue
    seen.add(key)
    for (const t of TURNS) { const next = drive(p, ride, car, t); if (next) queue.push(next) }
  }
  return false
}

/* ---------- The market: hear the prices of two sellers and buy the whole list for the money there is ---------- */

export interface Seller { name: string; emoji: string; hello: Say; questions: Choice[]; /** One for each thing of the list */ offers: Array<{ price: number; line: Say }> }
export interface BudgetPlay extends Mission {
  kind: "budget"; budget: number; list: Array<{ word: string; n: number; line: Say }>; sellers: Seller[]
  /** Even the lowest prices are a little too much until the child bargains */
  deal: { seller: number; item: number; price: number; questions: Choice[]; line: Say }
  end: Ending
}
export const lowest = (p: BudgetPlay, i: number) => Math.min(...p.sellers.map((s) => s.offers[i].price))

/* ---------- The beach: every choice is a phrase and leads somewhere else ---------- */

export interface PathScene { id: string; ru: string; art: PlayArt | "boat" | "sport" | "weather"; emoji: string; lines: Array<Say & { who: string }>; choices: Array<Say & { to: string }>; /** The name of the ending; an ending has no choices */ end: string }
export interface PathsPlay extends Mission { kind: "paths"; scenes: PathScene[] }

/* ---------- The school: notes lead from thing to thing, a lock closes every room ---------- */

export interface RoomThing { emoji: string; ru: string; x: number; y: number; size: number }
export type Lock =
  | { kind: "count"; asks: Array<{ line: Say; n: number }> }
  | { kind: "truth"; lines: Array<Say & { ok: boolean }> }
  /** The letters lie at the notes, one at each */
  | { kind: "word"; word: Say; letters: string[] }
export interface QuestRoom { name: string; look: "class" | "library" | "yard"; things: RoomThing[]; notes: Array<{ line: Say; at: number }>; lock: Lock }
export interface QuestPlay extends Mission { kind: "quest"; rooms: QuestRoom[]; end: Ending }

/* ---------- Grandma's house: put the things where they belong, then tell where they are ---------- */

export interface HouseRoom { id: string; name: Say; emoji: string; color: string }
export interface HousePlay extends Mission {
  kind: "house"; rooms: HouseRoom[]; jobs: Array<{ who: string; emoji: string; thing: string; room: string; line: Say }>
  asks: Array<{ who: string; emoji: string; thing: string; line: Say; replies: Choice[] }>; end: Ending
}

export type MissionPlay = LuggagePlay | NavigatorPlay | BudgetPlay | PathsPlay | QuestPlay | HousePlay
export const MISSION_GAMES: Record<MissionPlay["kind"], string> = { luggage: "Детектив с чемоданами", navigator: "Игра с картой", budget: "Покупки на бюджет", paths: "История с выбором", quest: "Квест-комната", house: "Помощь по дому" }
export const isMission = (p: { kind: string }): p is MissionPlay => p.kind in MISSION_GAMES

/* ---------- The texts, in the order of the game ---------- */

const row = (label: string, path: string, fields: PlayField[] = ["he", "translit", "ru"]): PlayRow => ({ label, path, fields })
const text = (label: string, path: string) => row(label, path, ["text"])
const picks = (items: Choice[], path: string, what = "вопрос") => items.map((q, i) => row(`${q.correct ? "Верный" : "Неверный"} ${what}`, `${path}.${i}`))
const ending = (who: string): PlaySection => ({ title: "В конце", rows: [text("Рассказчик", "end.ru"), row(who, "end.line")] })

/** Without the first screen and the words, which every game has */
export function missionSections(p: MissionPlay): PlaySection[] {
  const pic = (he: string) => p.words.find((w) => w.he === he)?.emoji ?? ""
  if (p.kind === "luggage") return [
    ...p.owners.map((o, i) => ({ title: `Пассажир ${i + 1}`, rows: [
      text("Имя", `owners.${i}.name`), row("Знакомится", `owners.${i}.hello`), row("Какой чемодан", `owners.${i}.look`), ...picks(o.questions, `owners.${i}.questions`), row("Что внутри", `owners.${i}.inside`), row("Спасибо", `owners.${i}.thanks`),
    ] })), ending("Майя говорит")]
  if (p.kind === "navigator") return [
    { title: "Команды водителю", rows: [row("Прямо", "turns.straight"), row("Направо", "turns.right"), row("Налево", "turns.left")] },
    ...p.rides.map((r, i) => ({ title: `Поездка ${i + 1}: ${r.name}, ${pic(r.to)}`, rows: [row(r.route ? "Пассажир диктует путь" : "Пассажир называет место", `rides.${i}.line`), row("На месте", `rides.${i}.arrive`)] })),
    ending("Водитель говорит")]
  if (p.kind === "budget") return [
    { title: "Список бабушки", rows: p.list.map((x, i) => row(`${x.n} × ${pic(x.word)}`, `list.${i}.line`)) },
    ...p.sellers.map((s, k) => ({ title: `Прилавок ${k + 1}`, rows: [
      text("Продавец", `sellers.${k}.name`), row("Здоровается", `sellers.${k}.hello`), ...picks(s.questions, `sellers.${k}.questions`), ...s.offers.map((o, i) => row(`${pic(p.list[i].word)} — цена ${o.price}`, `sellers.${k}.offers.${i}.line`)),
    ] })),
    { title: `Торгуемся: ${pic(p.list[p.deal.item].word)} за ${p.deal.price}`, rows: [...picks(p.deal.questions, "deal.questions", "способ"), row("Продавец согласен", "deal.line")] },
    ending("Бабушка говорит")]
  if (p.kind === "paths") return p.scenes.map((s, i) => ({ title: s.end ? `Концовка: ${s.end}` : `Сцена ${i + 1}`, rows: [
    ...(s.end ? [text("Название концовки", `scenes.${i}.end`)] : []), text("Рассказчик", `scenes.${i}.ru`), ...s.lines.map((l, k) => row(l.who, `scenes.${i}.lines.${k}`)), ...s.choices.map((_, k) => row(`Выбор ${k + 1}`, `scenes.${i}.choices.${k}`)),
  ] }))
  if (p.kind === "quest") return [
    ...p.rooms.map((r, i) => ({ title: r.name, rows: [
      ...r.notes.map((n, k) => row(`Записка ${k + 1}: ${r.things[n.at]?.ru}`, `rooms.${i}.notes.${k}.line`)),
      ...(r.lock.kind === "count" ? r.lock.asks.map((a, k) => row(`Замок, ответ ${a.n}`, `rooms.${i}.lock.asks.${k}.line`)) : r.lock.kind === "truth" ? r.lock.lines.map((l, k) => row(l.ok ? "Замок: правда" : "Замок: неправда", `rooms.${i}.lock.lines.${k}`)) : [row("Слово замка", `rooms.${i}.lock.word`, ["translit", "ru"])]),
    ] })), ending("Учитель говорит")]
  return [
    { title: "Комнаты", rows: p.rooms.map((r, i) => row(r.emoji, `rooms.${i}.name`)) },
    { title: "Разложить вещи", rows: p.jobs.map((j, i) => row(`${j.who}: ${pic(j.thing)}`, `jobs.${i}.line`)) },
    ...p.asks.map((a, i) => ({ title: `${a.who} ищет ${pic(a.thing)}`, rows: [row("Вопрос", `asks.${i}.line`), ...picks(a.replies, `asks.${i}.replies`, "ответ")] })),
    ending("Бабушка говорит")]
}

/** What is heard; the wrong choices are only read */
export function missionSpoken(p: MissionPlay): string[] {
  const right = (q: Choice[]) => q.filter((x) => x.correct).map((x) => x.he)
  const own =
    p.kind === "luggage" ? p.owners.flatMap((o) => [o.hello.he, o.look.he, ...right(o.questions), o.inside.he, o.thanks.he])
    : p.kind === "navigator" ? [...TURNS.map((t) => p.turns[t].he), ...p.rides.flatMap((r) => [r.line.he, r.arrive.he])]
    : p.kind === "budget" ? [...p.list.map((x) => x.line.he), ...p.sellers.flatMap((s) => [s.hello.he, ...right(s.questions), ...s.offers.map((o) => o.line.he)]), ...right(p.deal.questions), p.deal.line.he]
    : p.kind === "paths" ? p.scenes.flatMap((s) => [...s.lines, ...s.choices].map((l) => l.he))
    : p.kind === "quest" ? p.rooms.flatMap((r) => [...r.notes.map((n) => n.line.he), ...(r.lock.kind === "count" ? r.lock.asks.map((a) => a.line.he) : r.lock.kind === "truth" ? r.lock.lines.map((l) => l.he) : [r.lock.word.he])])
    : [...p.rooms.map((r) => r.name.he), ...p.jobs.map((j) => j.line.he), ...p.asks.flatMap((a) => [a.line.he, ...right(a.replies)])]
  return [...p.words.map((w) => w.he), ...own, ...(p.kind === "paths" ? [] : [p.end.line.he])]
}

/** A word renamed in the list is renamed wherever the game refers to it */
export function renameIn(p: MissionPlay, now: (he: string) => string) {
  const fact = (f: BagFacts) => { if (f.has) f.has = now(f.has); if (f.not) f.not = now(f.not) }
  if (p.kind === "luggage") { for (const b of p.bags) b.things = b.things.map(now); for (const o of p.owners) { fact(o.lookFacts); fact(o.insideFacts) } }
  if (p.kind === "navigator") { for (const x of p.places) x.word = now(x.word); for (const r of p.rides) r.to = now(r.to) }
  if (p.kind === "budget") for (const x of p.list) x.word = now(x.word)
  if (p.kind === "house") { for (const j of p.jobs) j.thing = now(j.thing); for (const a of p.asks) a.thing = now(a.thing) }
}

/* ---------- Can it be played to the end, and has every riddle one answer ---------- */

const oneRight = (q: Choice[]) => q.filter((x) => x.correct).length === 1

export function missionProblem(p: MissionPlay): string | null {
  const known = new Set(p.words.map((w) => w.he)), stranger = (list: string[]) => { const x = list.find((he) => !known.has(he)); return x ? `Слова «${x}» нет в списке` : null }
  if (p.kind === "luggage") {
    let left = p.bags
    for (const o of p.owners) {
      if (!oneRight(o.questions)) return `${o.name}: должен быть один верный вопрос`
      const some = left.filter((b) => bagFits(b, o.lookFacts)), one = some.filter((b) => bagFits(b, o.insideFacts))
      if (some.length < 2) return `${o.name}: чемодан ясен ещё до вопроса`
      if (one.length !== 1 || one[0].id !== o.bag) return `${o.name}: подходит чемоданов ${one.length}`
      left = left.filter((b) => b.id !== o.bag)
    }
    return left.length === 1 ? stranger(p.bags.flatMap((b) => b.things)) : "В конце должен остаться один чемодан"
  }
  if (p.kind === "navigator") {
    for (const [i, r] of p.rides.entries()) {
      let car: Car | null = { at: r.from, dir: r.dir }
      if (arrived(p, r, car)) return `Поездка ${i + 1} начинается там же, где кончается`
      for (const t of r.route ?? []) car = car && !arrived(p, r, car) ? drive(p, r, car, t) : null
      if (r.route ? !car || !arrived(p, r, car) : !reachable(p, r)) return `Поездка ${i + 1}: до места не доехать`
    }
    return stranger([...p.places.map((x) => x.word), ...p.rides.map((r) => r.to)])
  }
  if (p.kind === "budget") {
    if (p.sellers.some((s) => s.offers.length !== p.list.length)) return "Цен меньше, чем покупок"
    if (![...p.sellers.map((s) => s.questions), p.deal.questions].every(oneRight)) return "Верная фраза должна быть одна"
    const sum = p.list.reduce((n, _, i) => n + lowest(p, i), 0), d = p.deal, was = p.sellers[d.seller].offers[d.item].price
    if (was !== lowest(p, d.item)) return "Торговаться нужно там, где дешевле"
    return sum > p.budget && sum - was + d.price <= p.budget ? stranger(p.list.map((x) => x.word)) : `Самые дешёвые покупки стоят ${sum}, со скидкой ${sum - was + d.price}, а денег ${p.budget}`
  }
  if (p.kind === "paths") {
    const at = (id: string) => p.scenes.find((s) => s.id === id), seen = new Set<string>()
    const walk = (id: string, way: string[]): string | null => {
      const s = at(id)
      if (!s) return `Нет сцены «${id}»`
      if (way.includes(id)) return `История ходит по кругу: «${id}»`
      seen.add(id)
      if (s.end ? s.choices.length : s.choices.length < 2) return `В сцене «${id}» не то число выборов`
      for (const c of s.choices) { const bad = walk(c.to, [...way, id]); if (bad) return bad }
      return null
    }
    return walk(p.scenes[0]?.id ?? "", []) ?? (seen.size === p.scenes.length ? null : "Есть сцена, в которую не попасть")
  }
  if (p.kind === "quest") {
    const bad = p.rooms.find((r) => r.notes.some((n) => !r.things[n.at]) || new Set(r.notes.map((n) => n.at)).size !== r.notes.length || (r.lock.kind === "word" && r.lock.letters.length !== r.notes.length))
    return bad ? `${bad.name}: записки не сходятся с комнатой` : null
  }
  const rooms = new Set(p.rooms.map((r) => r.id))
  if (p.jobs.some((j) => !rooms.has(j.room))) return "Вещь некуда положить"
  if (p.asks.some((a) => !oneRight(a.replies) || !p.jobs.some((j) => j.thing === a.thing))) return "У каждого вопроса должен быть один верный ответ"
  return stranger([...p.jobs, ...p.asks].map((x) => x.thing))
}
