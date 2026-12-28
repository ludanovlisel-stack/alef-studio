"use client"

import Link from "next/link"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Loader2, Play, Save, Trash2, Volume2 } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input, Textarea } from "@/components/ui/input"
import { KidsDuplicateButton } from "@/components/teacher/KidsDuplicateButton"
import { fieldPath, PLAY_NAMES, playSections, playText, playUnvoiced, type PlayAge, type PlayData, type PlayField, type PlayRow } from "@/lib/kids-play"
import { talkAudioKey } from "@/lib/talk"
import { deleteKidsLesson } from "@/server/actions/kids"
import { deleteMission } from "@/server/actions/missions"
import { saveKidsPlay, voiceKidsPlay } from "@/server/actions/kids-play"

const FIELD: Record<PlayField, string> = { he: "Иврит", translit: "Чтение", ru: "Перевод", heF: "Для девочки", translitF: "Чтение для девочки", text: "" }
const AGES: Array<[PlayAge, string]> = [["young", "6–8 лет, ещё не читает"], ["older", "6–8 лет, уже читает"], ["teen", "9–12 лет"]]

interface Props { lesson: { id: string; title: string; emoji: string; sortOrder: number; isActive: boolean }; data: PlayData; /** A mission of the 9–12 cabinet: the age is known, the rest is the same */ mission?: boolean }

/** A play lesson or a mission as the teacher corrects it: every text of the game in the order of the game */
export function KidsPlayEditor({ lesson, data, mission = false }: Props) {
  const place = mission ? "mission" : "lesson", home = mission ? `/teacher/kids/missions/${lesson.id}` : `/teacher/kids/${lesson.id}`
  const router = useRouter()
  const [head, setHead] = useState(lesson)
  const [ages, setAges] = useState(data.ages)
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState<"save" | "voice" | "delete" | null>(null)
  const [left, setLeft] = useState<number | null>(null)
  const unvoiced = playUnvoiced(data).length

  const change = (patch: Partial<Props["lesson"]>) => { setHead({ ...head, ...patch }); setDirty(true) }
  const value = (path: string) => edits[path] ?? playText(data.play, path)
  const edit = (path: string, v: string) => { setEdits({ ...edits, [path]: v }); setDirty(true) }

  async function save() {
    setBusy("save")
    const res = await saveKidsPlay(lesson.id, { title: head.title, emoji: head.emoji, sortOrder: head.sortOrder, isActive: head.isActive, ages, edits }, place)
      .catch(() => ({ success: false as const, error: "Не сохранилось. Проверьте интернет и нажмите ещё раз" }))
    setBusy(null)
    if (!res.success) { toast.error(res.error); return }
    setDirty(false)
    toast.success(mission ? "Миссия сохранена" : "Урок сохранён")
    router.refresh()
  }

  async function voiceAll() {
    setBusy("voice"); setLeft(unvoiced)
    for (;;) {
      const res = await voiceKidsPlay(lesson.id, place).catch(() => ({ success: false as const, error: "Озвучка прервалась. Нажмите ещё раз, готовые фразы сохранились" }))
      if (!res.success) { toast.error(res.error); break }
      setLeft(res.left)
      if (!res.left) { toast.success("Всё озвучено"); break }
    }
    setBusy(null); setLeft(null)
    router.refresh()
  }

  async function remove() {
    if (!confirm(mission ? "Удалить миссию вместе с очками детей за неё? Это нельзя отменить. Чтобы просто убрать миссию, скройте её." : "Удалить урок вместе со звёздами детей за него? Это нельзя отменить. Чтобы просто убрать урок, скройте его.")) return
    setBusy("delete")
    const res = await (mission ? deleteMission : deleteKidsLesson)(lesson.id).catch(() => ({ success: false, error: "Не удалось удалить" }))
    if (!res.success) { setBusy(null); toast.error(res.error ?? "Не удалось удалить"); return }
    router.push("/teacher/kids")
    router.refresh()
  }

  function field(r: PlayRow, f: PlayField) {
    const path = fieldPath(r, f), v = value(path), hebrew = f === "he" || f === "heF"
    const url = hebrew ? data.audio[talkAudioKey(v)] : undefined
    return (
      <div key={f} className={cn("flex min-w-0 items-end gap-2", f === "text" && "sm:col-span-full")}>
        <label className="block min-w-0 flex-1 space-y-1">
          <span className={cn("block text-label text-muted-foreground", f === "text" && "sr-only")}>{FIELD[f] || r.label}</span>
          {f === "text"
            ? <Textarea rows={2} value={v} onChange={(e) => edit(path, e.target.value)} />
            : <Input value={v} dir={hebrew ? "rtl" : undefined} lang={hebrew ? "he" : undefined} placeholder={f === "heF" ? "так же" : undefined} onChange={(e) => edit(path, e.target.value)} className={cn("min-h-11", hebrew && "font-hebrew text-[20px]")} />}
        </label>
        {url && <button type="button" aria-label={`Послушать: ${v}`} title="Послушать" onClick={() => void new Audio(url).play().catch(() => toast.error("Звук не загрузился"))} className="ds-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line text-ink hover:bg-neutral-soft"><Volume2 className="h-4 w-4" aria-hidden="true" /></button>}
      </div>
    )
  }

  const pill = "ds-press inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink hover:bg-neutral-soft"
  return (
    <div className="mx-auto max-w-4xl px-5 py-6 pb-28 sm:px-8 sm:py-8 sm:pb-28">
      <Link href="/teacher/kids" className={pill}><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Детские уроки</Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-ink-2">{PLAY_NAMES[data.play.kind]}</p>
          <h1 className="text-h3 font-normal tracking-[-0.035em] text-ink">{lesson.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`${home}/play`} className={pill}><Play className="h-4 w-4" aria-hidden="true" /> Играть</Link>
          <KidsDuplicateButton id={lesson.id} what={place} className="h-11 border border-line px-4 text-sm" />
          <button type="button" onClick={remove} disabled={!!busy} className={cn(pill, "text-rose-700 hover:bg-rose-50")}><Trash2 className="h-4 w-4" aria-hidden="true" /> Удалить</button>
        </div>
      </div>

      <section className="mt-6 grid gap-4 rounded-panel border border-line p-5 sm:grid-cols-[90px_1fr_110px]">
        <label className="space-y-1.5"><span className="block text-sm font-medium text-ink">Значок</span><Input value={head.emoji} onChange={(e) => change({ emoji: e.target.value })} className="min-h-11 text-center text-[24px]" /></label>
        <label className="space-y-1.5"><span className="block text-sm font-medium text-ink">Название (видят дети)</span><Input value={head.title} onChange={(e) => change({ title: e.target.value })} className="min-h-11" /></label>
        <label className="space-y-1.5"><span className="block text-sm font-medium text-ink">Порядок</span><Input type="number" min={0} value={head.sortOrder} onChange={(e) => change({ sortOrder: parseInt(e.target.value) || 0 })} className="min-h-11" /></label>
        <fieldset className="sm:col-span-3">
          <legend className="text-sm font-medium text-ink">Кому показывать</legend>
          {mission ? <p className="mt-1 text-sm text-ink-2">Детям 9–12 лет, в разделе «Миссии»</p> : <div className="mt-1 flex flex-wrap gap-x-5">
            {AGES.map(([a, label]) => (
              <label key={a} className="flex min-h-11 items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={ages.includes(a)} onChange={(e) => { setAges(e.target.checked ? [...ages, a] : ages.filter((x) => x !== a)); setDirty(true) }} className="h-5 w-5 accent-[#e2ad6c]" />{label}
              </label>
            ))}
          </div>}
          <label className="mt-1 flex min-h-11 items-center gap-2 border-t border-line pt-2 text-sm font-medium text-ink">
            <input type="checkbox" checked={head.isActive} onChange={(e) => change({ isActive: e.target.checked })} className="h-5 w-5 accent-[#e2ad6c]" />{mission ? "Миссия открыта для детей" : "Урок открыт для детей"}
          </label>
        </fieldset>
      </section>

      {playSections(data.play).map((s) => (
        <section key={s.title} className="mt-4 rounded-panel border border-line p-5">
          <h2 className="text-lead font-medium text-ink">{s.title}</h2>
          <div className="mt-3 space-y-4">
            {s.rows.map((r) => (
              <div key={r.path} role="group" aria-label={r.label}>
                <p className="mb-1.5 text-sm font-medium text-ink">{r.label}</p>
                <div className={cn("grid gap-2.5", r.fields.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>{r.fields.map((f) => field(r, f))}</div>
              </div>
            ))}
          </div>
        </section>
      ))}

      <div data-savebar="" className="sticky bottom-[calc(var(--lx-bar)+8px)] z-10 mt-5 flex flex-wrap items-center gap-3 rounded-panel border border-lx-cream/22 bg-lx-deep p-3 shadow-lg lg:bottom-4">
        <Button onClick={save} disabled={!!busy || !dirty}>{busy === "save" ? <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="me-2 h-4 w-4" aria-hidden="true" />}{dirty ? "Сохранить изменения" : "Сохранено"}</Button>
        {(unvoiced > 0 || busy === "voice") && <Button variant="outline" onClick={voiceAll} disabled={!!busy || dirty}>{busy === "voice" ? <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Volume2 className="me-2 h-4 w-4" aria-hidden="true" />}{busy === "voice" ? `Озвучиваю, осталось ${left ?? unvoiced}` : `Озвучить фразы: ${unvoiced}, платно`}</Button>}
        {unvoiced > 0 && dirty && <span className="text-sm text-ink-2">Озвучить можно после сохранения</span>}
        {!unvoiced && busy !== "voice" && <span className="text-sm text-ink-2">Все фразы озвучены</span>}
      </div>
    </div>
  )
}
