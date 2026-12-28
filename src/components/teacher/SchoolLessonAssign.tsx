"use client"

import Link from "next/link"
import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Check, Plus, UserPlus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { addSchoolLessons, removeSchoolLesson } from "@/server/actions/school-lessons"

export interface SchoolOption { id: string; title: string; emoji: string; label: string }
/** score — the best result; null — not taken yet. fromClass — seen because of the student's class or bagrut */
export interface SchoolGiven extends SchoolOption { score: number | null; fromClass: boolean }

/** Student page: the school lessons this student sees, and picking more of them one by one, of any class */
export function SchoolLessonsPanel({ studentId, given, others }: { studentId: string; given: SchoolGiven[]; others: SchoolOption[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return others.filter((o) => `${o.title} ${o.label}`.toLowerCase().includes(s))
  }, [others, q])
  const labels = [...new Set(list.map((o) => o.label))]

  const toggle = (id: string) => setPicked((s) => {
    const n = new Set(s)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })
  const close = () => { setOpen(false); setPicked(new Set()); setQ("") }

  function save() {
    start(async () => {
      const r = await addSchoolLessons([studentId], [...picked])
      if (!r.success) { toast.error(r.error); return }
      toast.success(picked.size === 1 ? "Урок добавлен ученику" : `Уроков добавлено: ${picked.size}`)
      close()
      router.refresh()
    })
  }
  function remove(id: string) {
    start(async () => {
      const r = await removeSchoolLesson(studentId, id)
      if (!r.success) { toast.error(r.error); return }
      router.refresh()
    })
  }

  return (
    <div className="mt-5 border-t border-lx-cream/10 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-small font-semibold text-foreground">Школьные уроки этого ученика</h3>
          <p className="mt-0.5 text-label text-muted-foreground">Можно добавить отдельные уроки любого класса, сам класс выбирать не обязательно</p>
        </div>
        {!open && <Button size="sm" variant="outline" className="min-h-11" onClick={() => setOpen(true)}><Plus /> Добавить урок</Button>}
      </div>

      {given.length > 0
        ? (
          <ul className="mt-3 space-y-1">
            {given.map((l) => (
              <li key={l.id} className="flex min-h-11 items-center gap-2 rounded-card border border-lx-cream/10 ps-3">
                <span aria-hidden>{l.emoji}</span>
                <span className="min-w-0 flex-1 py-2 text-small text-foreground">
                  <bdi>{l.title}</bdi>{" "}
                  <span className="text-label text-muted-foreground">· {l.label} · {l.score === null ? "ещё не проходил" : `пройден, ${l.score}%`}</span>
                </span>
                {!l.fromClass && l.score === null && (
                  <Button type="button" size="icon" variant="ghost" className="h-11 w-11" aria-label={`Убрать урок: ${l.title}`} disabled={pending} onClick={() => remove(l.id)}><X /></Button>
                )}
              </li>
            ))}
          </ul>
        )
        : !open && <p className="mt-3 text-small text-muted-foreground">Пока ни одного урока.</p>}

      {open && (
        <div className="mt-4 space-y-3 border-t border-lx-cream/10 pt-4">
          {others.length > 0
            ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="sl-q">Найти урок</Label>
                  <Input id="sl-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Название или класс" />
                </div>
                <div className="max-h-80 overflow-y-auto rounded-card border border-lx-cream/10 p-1">
                  {labels.map((label) => (
                    <div key={label}>
                      <p className="px-2 pt-2 text-label font-semibold text-muted-foreground">{label}</p>
                      <ul>
                        {list.filter((o) => o.label === label).map((o) => (
                          <li key={o.id}>
                            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-card px-2 py-1.5 hover:bg-lx-cream/5 has-[:checked]:bg-lx-sand/10">
                              <input type="checkbox" checked={picked.has(o.id)} onChange={() => toggle(o.id)} className="h-4 w-4 shrink-0 accent-[var(--color-lx-sand)]" />
                              <span aria-hidden>{o.emoji}</span>
                              <span className="min-w-0 text-small text-foreground"><bdi>{o.title}</bdi></span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  {!list.length && <p className="px-2 py-3 text-small text-muted-foreground">Ничего не найдено</p>}
                </div>
              </>
            )
            : <p className="text-small text-muted-foreground">Других открытых школьных уроков пока нет.</p>}
          <p className="text-label text-muted-foreground">
            Нет нужной темы? <Link href="/teacher/kids/school/new" className="underline underline-offset-2">Создать новый урок</Link>. Скрытые уроки здесь не показываются.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" size="sm" variant="ghost" className="min-h-11" onClick={close}>Отмена</Button>
            <Button type="button" size="sm" className="min-h-11" loading={pending} disabled={!picked.size} onClick={save}>
              <Check /> Добавить{picked.size ? ` (${picked.size})` : ""}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

/** The list of school lessons: giving one lesson to students right from its row */
export function GiveSchoolLesson({ lessonId, title, students }: {
  lessonId: string; title: string
  /** has — the student already sees this lesson */
  students: { id: string; name: string; has: boolean }[]
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const seen = students.filter((s) => s.has).length

  function save() {
    start(async () => {
      const r = await addSchoolLessons(picked, [lessonId])
      if (!r.success) { toast.error(r.error); return }
      toast.success(picked.length === 1 ? "Урок добавлен ученику" : `Урок добавлен ученикам: ${picked.length}`)
      setPicked([])
      setOpen(false)
      router.refresh()
    })
  }

  return (
    <div className="pb-3 sm:ps-10">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}
        className="ds-press inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-small font-medium text-ink hover:bg-neutral-soft">
        <UserPlus className="h-4 w-4" aria-hidden />
        <span className="whitespace-nowrap">Добавить ученику</span>{seen ? <span className="whitespace-nowrap text-ink-2">· уже видят: {seen}</span> : null}
      </button>
      {open && (
        <fieldset className="mt-2 rounded-card border border-line p-2">
          <legend className="sr-only">Кому добавить урок «{title}»</legend>
          {students.length === 0 && <p className="px-2 py-2 text-small text-ink-2">Учеников пока нет.</p>}
          <ul className="max-h-72 overflow-y-auto">
            {students.map((s) => (
              <li key={s.id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-card px-2 text-small text-ink has-[:disabled]:cursor-default">
                  <input type="checkbox" className="h-4 w-4 shrink-0 accent-[var(--color-lx-sand)]" disabled={s.has} checked={s.has || picked.includes(s.id)}
                    onChange={() => setPicked((p) => (p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id]))} />
                  <span>{s.name}{s.has && <span className="text-ink-2"> · уже видит</span>}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex justify-end">
            <Button type="button" size="sm" className="min-h-11" loading={pending} disabled={!picked.length} onClick={save}><Check /> Добавить{picked.length ? ` (${picked.length})` : ""}</Button>
          </div>
        </fieldset>
      )}
    </div>
  )
}
