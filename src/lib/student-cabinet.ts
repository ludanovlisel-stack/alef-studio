// Which cabinet a student sees. Kept in two columns: isKid (a children's cabinet) and kidAge (whose).
// 12+ is the adult cabinet of a schoolchild: isKid is off, kidAge says "school"
export const CABINETS = [
  { key: "adult", label: "Взрослый", hint: "Обычный кабинет: курс, упражнения, карточки" },
  { key: "school", label: "12+ · школьник", hint: "Кабинет как у взрослых, на главной — уроки по школьной программе. Взрослый тест перед началом не нужен" },
  { key: "teen", label: "9–12 лет · миссии", hint: "Детский кабинет: миссии «Путешествие по Израилю»" },
  { key: "older", label: "6–8 лет · уже читает", hint: "Детский кабинет: слоги, слова и «собери фразу»" },
  { key: "young", label: "6–8 лет · ещё не читает", hint: "Детский кабинет: картинки и звук, под словами чтение русскими буквами" },
] as const
export type Cabinet = (typeof CABINETS)[number]["key"]

export function cabinetOf(s: { isKid: boolean; kidAge: string }): Cabinet {
  if (!s.isKid) return s.kidAge === "school" ? "school" : "adult"
  return s.kidAge === "teen" || s.kidAge === "older" ? s.kidAge : "young"
}

export function cabinetFields(c: Cabinet): { isKid: boolean; kidAge: string } {
  return c === "adult" ? { isKid: false, kidAge: "young" } : { isKid: c !== "school", kidAge: c }
}
