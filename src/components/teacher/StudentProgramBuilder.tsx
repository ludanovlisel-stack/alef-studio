"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ArrowDown, ArrowUp, Check, PenLine, Sparkles, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input, Select, Textarea } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { HEBREW_LEVELS, getLevelLabel } from "@/lib/utils"
import { applyStudentProgram, suggestStudentProgram } from "@/server/actions/student-program-builder"
import type { ProgramItem } from "@/server/services/program-builder"

/**
 * «Собрать программу под ученика»: the teacher writes what the student needs, the site picks her ready
 * lessons from all courses in order and marks the topics that have none; she edits the list and assigns it.
 */
export function StudentProgramBuilder({ studentId, level, courseTitle, initial }: {
  studentId: string; level: string; courseTitle: string | null
  /** A ready list to start from (the staging showcase) */
  initial?: { needs: string; items: ProgramItem[] }
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [open, setOpen] = useState(!!initial)
  const [needs, setNeeds] = useState(initial?.needs ?? "")
  const [lvl, setLvl] = useState(HEBREW_LEVELS.includes(level as never) ? level : "ALEF")
  const [count, setCount] = useState("10")
  const [items, setItems] = useState<ProgramItem[] | null>(initial?.items ?? null)
  const [newTitle, setNewTitle] = useState("")
  const [mode, setMode] = useState<"replace" | "append">("append")

  const toWrite = items?.filter((i) => !i.lessonId).length ?? 0

  function suggest(e: React.FormEvent) {
    e.preventDefault()
    start(async () => {
      const r = await suggestStudentProgram({ studentId, needs, level: lvl, count: Number(count) })
      if (!r.success) { toast.error(r.error); return }
      setItems(r.data)
    })
  }
  const move = (i: number, d: -1 | 1) => setItems((list) => {
    if (!list) return list
    const next = [...list]
    const j = i + d
    if (j < 0 || j >= next.length) return list
    ;[next[i], next[j]] = [next[j], next[i]]
    return next
  })
  const remove = (i: number) => setItems((list) => list?.filter((_, k) => k !== i) ?? null)
  function addNew() {
    const t = newTitle.trim()
    if (!t) return
    setItems((list) => [...(list ?? []), { title: t, topic: t, level: lvl }])
    setNewTitle("")
  }
  function assign() {
    if (!items?.length) return
    start(async () => {
      const r = await applyStudentProgram({
        studentId, mode: courseTitle ? mode : "append", level: lvl as never,
        items: items.map((i) => ({ lessonId: i.lessonId, title: i.title, topic: i.topic })),
      })
      if (!r.success) { toast.error(r.error); return }
      toast.success(r.data.writing
        ? `Назначено уроков: ${r.data.assigned}. Новые (${r.data.writing}) пишутся — появятся у ученика по мере готовности`
        : `Назначено уроков: ${r.data.assigned}`)
      setItems(null); setNeeds(""); setOpen(false)
      router.refresh()
    })
  }

  return (
    <div className="bg-card border rounded-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-small font-semibold text-foreground">
            <Sparkles className="h-4 w-4 text-lx-sand" aria-hidden /> Собрать программу под ученика
          </h2>
          <p className="mt-0.5 text-label text-muted-foreground">Напишите, что нужно пройти, — сайт подберёт готовые уроки из всех курсов и выстроит порядок</p>
        </div>
        {!open && <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Собрать</Button>}
      </div>

      {open && (
        <form onSubmit={suggest} className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="pb-needs">Что точно нужно пройти</Label>
            <Textarea id="pb-needs" rows={3} maxLength={1500} value={needs} onChange={(e) => setNeeds(e.target.value)}
              placeholder="Например: прошедшее время, числа и цены, разговор в магазине и у врача. Без имени ученика." />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pb-level">Уровень</Label>
              <Select id="pb-level" value={lvl} onChange={(e) => setLvl(e.target.value)}>
                {HEBREW_LEVELS.map((l) => <option key={l} value={l}>{getLevelLabel(l)}</option>)}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pb-count">Сколько уроков, примерно</Label>
              <Input id="pb-count" type="number" inputMode="numeric" min={3} max={30} value={count} onChange={(e) => setCount(e.target.value)} />
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => { setOpen(false); setItems(null) }}>Отмена</Button>
            <Button type="submit" size="sm" loading={pending && !items}>{items ? "Подобрать заново" : "Подобрать уроки"}</Button>
          </div>
        </form>
      )}

      {open && items && (
        <div className="mt-5 border-t border-lx-cream/10 pt-4">
          <p className="mb-2 text-small font-medium text-foreground">Программа — {items.length} {items.length === 1 ? "урок" : "уроков"}. Поменяйте порядок или уберите лишнее.</p>
          <ol className="space-y-2">
            {items.map((it, i) => (
              <li key={`${it.lessonId ?? it.title}-${i}`} className="flex flex-wrap items-start gap-x-2 rounded-card border border-lx-cream/10 px-3 py-2 sm:flex-nowrap">
                <span className="mt-0.5 w-6 shrink-0 text-right text-small font-semibold text-muted-foreground">{i + 1}.</span>
                <div className="min-w-0 flex-1 basis-[calc(100%-2rem)] sm:basis-auto">
                  <p className="text-small font-medium text-foreground">
                    {it.title}
                    {!it.lessonId && (
                      <span className="ms-2 inline-flex items-center gap-1 rounded-full border border-lx-sand/50 px-2 py-0.5 align-middle text-label text-lx-sand">
                        <PenLine className="h-3 w-3" aria-hidden /> новый урок
                      </span>
                    )}
                    {it.passed && <span className="ms-2 text-label text-success">уже пройден</span>}
                  </p>
                  <p className="text-label text-muted-foreground">
                    {it.lessonId ? `${it.source} · ${getLevelLabel(it.level)}` : "Готового урока нет — сайт напишет его, когда вы назначите программу"}
                    {it.why ? ` · ${it.why}` : ""}
                  </p>
                </div>
                <div className="ms-auto flex shrink-0 items-center">
                  <Button type="button" size="icon" variant="ghost" aria-label="Выше" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                  <Button type="button" size="icon" variant="ghost" aria-label="Ниже" disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                  <Button type="button" size="icon" variant="ghost" aria-label="Убрать" onClick={() => remove(i)}><X /></Button>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-3 flex flex-wrap gap-2">
            <Input aria-label="Тема нового урока" className="min-w-0 flex-1" value={newTitle} maxLength={120}
              onChange={(e) => setNewTitle(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addNew() } }}
              placeholder="Добавить тему, которой не хватает" />
            <Button type="button" size="sm" variant="outline" onClick={addNew} disabled={!newTitle.trim()}>Добавить</Button>
          </div>

          {courseTitle && (
            <fieldset className="mt-4 space-y-2">
              <legend className="mb-1 text-small font-medium text-foreground">Ученик сейчас в курсе «{courseTitle}». Что с ним сделать?</legend>
              {([
                ["replace", "Заменить курс этой программой", "Пройденные уроки курса сохранятся, остальные уйдут из программы"],
                ["append", "Оставить курс, а эти уроки — после него", "Сначала оставшиеся уроки курса, потом эти"],
              ] as const).map(([v, label, hint]) => (
                <label key={v} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-card border border-lx-cream/10 px-3 py-2 has-[:checked]:border-lx-sand/60">
                  <input type="radio" name="pb-mode" value={v} checked={mode === v} onChange={() => setMode(v)} className="mt-1 accent-[var(--color-lx-sand)]" />
                  <span><span className="block text-small text-foreground">{label}</span><span className="block text-label text-muted-foreground">{hint}</span></span>
                </label>
              ))}
            </fieldset>
          )}

          {toWrite > 0 && (
            <p className="mt-3 text-label text-muted-foreground">
              Новых уроков: {toWrite}. Их напишет ИИ за несколько минут каждый; у ученика они встанут на своё место, когда будут готовы. Их можно поправить в «Уроках», курс «Под ученика».
            </p>
          )}
          <div className="mt-4 flex justify-end">
            <Button size="sm" loading={pending} disabled={!items.length} onClick={assign}><Check /> Назначить ученику</Button>
          </div>
        </div>
      )}
    </div>
  )
}
