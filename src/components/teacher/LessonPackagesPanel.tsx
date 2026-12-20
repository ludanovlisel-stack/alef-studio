"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { AlertTriangle, ChevronDown, Minus, Package, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input, Select } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { addLessonPackage, adjustLessonPackage, deleteLessonPackage } from "@/server/actions/lesson-packages"
import type { PackagesSummary, PackageView } from "@/server/services/lesson-packages"

// The site's plans as starting values; «Другое» leaves every field to the teacher
const KINDS = {
  pack10: { label: "Пакет из 10 занятий — 630 ₪", lessons: 10, price: 630, months: 3 },
  pack20: { label: "Пакет из 20 занятий — 1190 ₪", lessons: 20, price: 1190, months: 6 },
  single: { label: "Разовое занятие — 70 ₪", lessons: 1, price: 70, months: 0 },
  other: { label: "Другое", lessons: 0, price: 0, months: 0 },
} as const
type Kind = keyof typeof KINDS

const TZ = "Asia/Jerusalem"
const todayIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date())
function addMonths(iso: string, months: number) {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCMonth(d.getUTCMonth() + months)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}
const ru = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: TZ })
const ends = (p: PackageView) => (p.expiresAt ? `до ${ru(p.expiresAt)}` : "без срока")
const STATE = { active: "действует", used: "использован", expired: "срок вышел" } as const

export function LessonPackagesPanel({ studentId, summary }: { studentId: string; summary: PackagesSummary }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [adding, setAdding] = useState(false)
  const [fix, setFix] = useState<{ delta: 1 | -1; reason: string } | null>(null)
  const [showAll, setShowAll] = useState(false)
  const cur = summary.current

  const run = (fn: () => Promise<{ success: boolean; error?: string }>, ok: string, after?: () => void) =>
    start(async () => {
      const r = await fn()
      if (!r.success) { toast.error(r.error ?? "Ошибка"); return }
      toast.success(ok)
      after?.()
      router.refresh()
    })

  return (
    <div className="bg-card border rounded-card p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-small font-semibold text-foreground">
          <Package className="h-4 w-4 text-lx-sand" /> Пакеты уроков
        </h2>
        {!adding && (
          <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
            <Plus /> Добавить оплату
          </Button>
        )}
      </div>

      {cur ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="font-display text-h2 leading-none text-lx-text">
              Осталось {cur.left} <span className="whitespace-nowrap text-title text-muted-foreground">из {cur.lessons}</span>
            </p>
            <p className="text-small text-muted-foreground">оплачен {ru(cur.paidAt)} · {ends(cur)}</p>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-lx-cream/10" role="progressbar" aria-valuemin={0} aria-valuemax={cur.lessons} aria-valuenow={cur.lessons - cur.left} aria-label="Использовано уроков">
            <div className="h-full rounded-full bg-lx-sand" style={{ width: `${Math.min(100, ((cur.lessons - cur.left) / cur.lessons) * 100)}%` }} />
          </div>
          <p className="text-label text-muted-foreground">
            Проведено по календарю: {cur.held}
            {cur.corrected !== 0 && <> · ваши правки: {cur.corrected > 0 ? `+${cur.corrected}` : cur.corrected}</>}
          </p>

          {fix ? (
            <div className="space-y-2 rounded-card border border-lx-cream/15 p-3">
              <Label htmlFor="pk-reason" className="text-small">
                {fix.delta === 1 ? "Списать урок — причина (необязательно)" : "Вернуть урок — причина (необязательно)"}
              </Label>
              <Input id="pk-reason" value={fix.reason} maxLength={200} onChange={(e) => setFix({ ...fix, reason: e.target.value })}
                placeholder={fix.delta === 1 ? "Например: отмена меньше чем за 24 часа" : "Например: урок отменила я"} />
              <div className="flex flex-wrap justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setFix(null)}>Отмена</Button>
                <Button size="sm" loading={pending}
                  onClick={() => run(() => adjustLessonPackage(cur.id, fix.delta, fix.reason), fix.delta === 1 ? "Урок списан" : "Урок возвращён", () => setFix(null))}>
                  {fix.delta === 1 ? "Списать" : "Вернуть"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setFix({ delta: 1, reason: "" })}><Minus /> Списать урок</Button>
              <Button size="sm" variant="outline" onClick={() => setFix({ delta: -1, reason: "" })}><Plus /> Вернуть урок</Button>
            </div>
          )}
        </div>
      ) : (
        <p className="text-small text-muted-foreground">
          {summary.packages.length ? "Действующего пакета нет: все оплаченные уроки использованы или срок вышел." : "Оплат пока нет. Добавьте оплату — и сайт будет сам считать, сколько уроков осталось."}
        </p>
      )}

      {summary.uncovered > 0 && (
        <p className="mt-3 flex items-start gap-2 rounded-card border border-warning/40 bg-warning/10 px-3 py-2 text-small text-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          Занятий без оплаченного пакета: {summary.uncovered}. Они прошли после первой оплаты, но ни один пакет их не покрыл.
        </p>
      )}

      {adding && <AddForm studentId={studentId} onDone={() => { setAdding(false); router.refresh() }} onCancel={() => setAdding(false)} />}

      {summary.packages.length > 0 && (
        <div className="mt-4 border-t border-lx-cream/10 pt-3">
          <button type="button" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}
            className="flex min-h-11 items-center gap-1.5 text-small font-medium text-muted-foreground hover:text-foreground">
            <ChevronDown className={cn("h-4 w-4 transition-transform", showAll && "rotate-180")} />
            Все оплаты ({summary.packages.length})
          </button>
          {showAll && (
            <ul className="mt-2 space-y-2">
              {[...summary.packages].reverse().map((p) => (
                <li key={p.id} className="rounded-card border border-lx-cream/10 px-3 py-2.5 text-small">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-foreground">
                      {p.lessons === 1 ? "Разовое занятие" : `Пакет из ${p.lessons}`}{p.priceIls ? ` · ${p.priceIls} ₪` : ""}
                    </span>
                    <span className={cn("text-label", p.state === "active" ? "text-lx-sand" : "text-muted-foreground")}>{STATE[p.state]}</span>
                  </div>
                  <p className="mt-0.5 text-label text-muted-foreground">
                    оплачен {ru(p.paidAt)} · {ends(p)} · осталось {p.left} из {p.lessons}
                  </p>
                  {p.note && <p className="mt-0.5 text-label text-muted-foreground">{p.note}</p>}
                  {p.adjustments.length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-label text-muted-foreground">
                      {p.adjustments.map((a) => (
                        <li key={a.id}>{ru(a.createdAt)}: {a.delta > 0 ? "списан урок" : "возвращён урок"}{a.reason ? ` — ${a.reason}` : ""}</li>
                      ))}
                    </ul>
                  )}
                  <button type="button" disabled={pending}
                    onClick={() => { if (confirm("Удалить эту оплату? Её уроки перестанут считаться.")) run(() => deleteLessonPackage(p.id), "Оплата удалена") }}
                    className="mt-1 inline-flex min-h-9 items-center gap-1 text-label text-muted-foreground hover:text-danger">
                    <Trash2 className="h-3.5 w-3.5" /> Удалить (если внесли по ошибке)
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

function AddForm({ studentId, onDone, onCancel }: { studentId: string; onDone: () => void; onCancel: () => void }) {
  const [pending, start] = useTransition()
  const [kind, setKind] = useState<Kind>("pack10")
  const [lessons, setLessons] = useState("10")
  const [price, setPrice] = useState("630")
  const [paidAt, setPaidAt] = useState(todayIso())
  const [expiresAt, setExpiresAt] = useState(addMonths(todayIso(), 3))
  const [note, setNote] = useState("")

  function pick(k: Kind) {
    setKind(k)
    const p = KINDS[k]
    if (k !== "other") { setLessons(String(p.lessons)); setPrice(String(p.price)) }
    setExpiresAt(p.months ? addMonths(paidAt, p.months) : "")
  }
  function changePaid(v: string) {
    setPaidAt(v)
    const m = KINDS[kind].months
    if (m && v) setExpiresAt(addMonths(v, m))
  }

  function save(e: React.FormEvent) {
    e.preventDefault()
    start(async () => {
      const r = await addLessonPackage({
        studentId, lessons: Number(lessons), priceIls: price ? Number(price) : null,
        paidAt, expiresAt: expiresAt || null, note,
      })
      if (!r.success) { toast.error(r.error); return }
      toast.success("Оплата добавлена")
      onDone()
    })
  }

  return (
    <form onSubmit={save} className="mt-4 space-y-3 border-t border-lx-cream/10 pt-4">
      <div className="space-y-1.5">
        <Label htmlFor="pk-kind">Что оплачено</Label>
        <Select id="pk-kind" value={kind} onChange={(e) => pick(e.target.value as Kind)}>
          {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pk-lessons">Уроков</Label>
          <Input id="pk-lessons" type="number" inputMode="numeric" min={1} max={200} required value={lessons} onChange={(e) => setLessons(e.target.value)} disabled={kind !== "other"} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pk-price">Сумма, ₪</Label>
          <Input id="pk-price" type="number" inputMode="numeric" min={0} value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pk-paid">Дата оплаты</Label>
          <Input id="pk-paid" type="date" required value={paidAt} max={todayIso()} onChange={(e) => changePaid(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pk-exp">Действует до <span className="text-muted-foreground">(пусто — без срока)</span></Label>
          <Input id="pk-exp" type="date" value={expiresAt} min={paidAt} onChange={(e) => setExpiresAt(e.target.value)} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pk-note">Заметка <span className="text-muted-foreground">(необязательно, ученик её не видит)</span></Label>
        <Input id="pk-note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="Например: оплата через Bit" />
      </div>
      <p className="text-label text-muted-foreground">
        С дня оплаты сайт сам считает прошедшие занятия ученика из календаря (сайта и Google) и вычитает их из пакета.
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>Отмена</Button>
        <Button type="submit" size="sm" loading={pending}>Сохранить</Button>
      </div>
    </form>
  )
}
