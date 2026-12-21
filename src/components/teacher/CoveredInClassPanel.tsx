"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { BookCheck, Check, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { markLessonsCovered, unmarkLessonCovered } from "@/server/actions/lesson-covered"

export interface CoveredOption { id: string; title: string; /** Its number in the student's programme */ n?: number }

const israelToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date())

/**
 * «Прошли на уроке»: the teacher ticks the lessons she went through with the student in class, in any order;
 * they open for the student at once, marked to be repeated.
 */
export function CoveredInClassPanel({ studentId, programme, others, covered }: {
  studentId: string
  programme: CoveredOption[]
  others: CoveredOption[]
  covered: { id: string; title: string; day: string }[]
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(israelToday)
  const [q, setQ] = useState("")
  const [picked, setPicked] = useState<Set<string>>(new Set())

  const done = new Set(covered.map((c) => c.id))
  const match = (o: CoveredOption) => !done.has(o.id) && o.title.toLowerCase().includes(q.trim().toLowerCase())
  const list = useMemo(() => ({ programme: programme.filter(match), others: others.filter(match) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [programme, others, q, covered])

  const toggle = (id: string) => setPicked((s) => {
    const n = new Set(s)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })

  function save() {
    start(async () => {
      const r = await markLessonsCovered({ studentId, lessonIds: [...picked], date })
      if (!r.success) { toast.error(r.error); return }
      toast.success(picked.size === 1 ? "Урок открыт ученику для повторения" : `Уроков открыто для повторения: ${picked.size}`)
      setPicked(new Set()); setQ(""); setOpen(false)
      router.refresh()
    })
  }
  function unmark(id: string) {
    start(async () => {
      const r = await unmarkLessonCovered(studentId, id)
      if (!r.success) { toast.error(r.error); return }
      router.refresh()
    })
  }

  const row = (o: CoveredOption) => (
    <li key={o.id}>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-card px-2 py-1.5 hover:bg-lx-cream/5 has-[:checked]:bg-lx-sand/10">
        <input type="checkbox" checked={picked.has(o.id)} onChange={() => toggle(o.id)} className="h-4 w-4 shrink-0 accent-[var(--color-lx-sand)]" />
        {o.n ? <span className="w-7 shrink-0 text-right text-label font-semibold tabular-nums text-muted-foreground">{o.n}.</span> : null}
        <span className="min-w-0 text-small text-foreground"><bdi>{o.title}</bdi></span>
      </label>
    </li>
  )

  return (
    <div className="bg-card border rounded-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-small font-semibold text-foreground">
            <BookCheck className="h-4 w-4 text-lx-sand" aria-hidden /> Прошли на уроке
          </h2>
          <p className="mt-0.5 text-label text-muted-foreground">Отметьте уроки, которые вы прошли с учеником на занятии, в любом порядке, — они сразу откроются ему для повторения</p>
        </div>
        {!open && <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Отметить</Button>}
      </div>

      {covered.length > 0 && (
        <ul className="mt-3 space-y-1">
          {covered.map((c) => (
            <li key={c.id} className="flex items-center gap-2 rounded-card border border-lx-cream/10 ps-3">
              <span className="min-w-0 flex-1 py-2 text-small text-foreground"><bdi>{c.title}</bdi> <span className="text-label text-muted-foreground">· {c.day}</span></span>
              <Button type="button" size="icon" variant="ghost" aria-label={`Убрать отметку: ${c.title}`} disabled={pending} onClick={() => unmark(c.id)}><X /></Button>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <div className="mt-4 space-y-3 border-t border-lx-cream/10 pt-4">
          <div className="grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <div className="space-y-1.5">
              <Label htmlFor="cv-date">День занятия</Label>
              <Input id="cv-date" type="date" value={date} max={israelToday()} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cv-q">Найти урок</Label>
              <Input id="cv-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Часть названия" />
            </div>
          </div>
          <div className="max-h-80 overflow-y-auto rounded-card border border-lx-cream/10 p-1">
            {list.programme.length > 0 && (
              <>
                <p className="px-2 pt-1.5 text-label font-semibold uppercase tracking-wide text-muted-foreground">Программа ученика</p>
                <ul>{list.programme.map(row)}</ul>
              </>
            )}
            {list.others.length > 0 && (
              <>
                <p className="px-2 pt-3 text-label font-semibold uppercase tracking-wide text-muted-foreground">Другие ваши уроки</p>
                <ul>{list.others.map(row)}</ul>
              </>
            )}
            {!list.programme.length && !list.others.length && <p className="px-2 py-3 text-small text-muted-foreground">Ничего не найдено</p>}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => { setOpen(false); setPicked(new Set()) }}>Отмена</Button>
            <Button type="button" size="sm" loading={pending} disabled={!picked.size || !date} onClick={save}>
              <Check /> Отметить{picked.size ? ` (${picked.size})` : ""}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
