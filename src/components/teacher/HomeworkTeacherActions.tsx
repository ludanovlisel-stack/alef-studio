"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Pencil, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input, Textarea } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { deleteHomework, updateHomework } from "@/server/actions/homework"

/** «Изменить» and «Удалить» for a homework the teacher gave */
export function HomeworkTeacherActions({ hw }: {
  hw: { id: string; title: string; instructions: string | null; dueDate: string | null; submitted: boolean }
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(hw.title)
  const [instructions, setInstructions] = useState(hw.instructions ?? "")
  const [due, setDue] = useState(hw.dueDate ?? "")

  function save(e: React.FormEvent) {
    e.preventDefault()
    start(async () => {
      const r = await updateHomework({ homeworkId: hw.id, title, instructions, dueDate: due })
      if (!r.success) { toast.error(r.error); return }
      toast.success("Задание исправлено")
      setEditing(false)
      router.refresh()
    })
  }
  function remove() {
    const warn = hw.submitted ? "\n\nУченик уже сдал это задание — его ответ тоже удалится." : ""
    if (!confirm(`Удалить задание «${hw.title}»? Ученик больше не увидит его.${warn}`)) return
    start(async () => {
      const r = await deleteHomework(hw.id)
      if (!r.success) { toast.error(r.error); return }
      toast.success("Задание удалено")
      router.push("/teacher/homework")
      router.refresh()
    })
  }

  if (!editing) {
    return (
      <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
        <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil /> Изменить</Button>
        <Button size="sm" variant="ghost" className="text-destructive" loading={pending} onClick={remove}><Trash2 /> Удалить</Button>
      </div>
    )
  }
  return (
    <form onSubmit={save} className="mt-4 space-y-3 border-t border-border pt-4">
      <div className="space-y-1.5">
        <Label htmlFor="hw-title">Название</Label>
        <Input id="hw-title" value={title} maxLength={200} required onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="hw-text">Задание</Label>
        <Textarea id="hw-text" rows={6} value={instructions} maxLength={10000} onChange={(e) => setInstructions(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="hw-due">Срок</Label>
        <Input id="hw-due" type="date" className="block max-w-48" value={due} onChange={(e) => setDue(e.target.value)} />
      </div>
      <p className="text-label text-muted-foreground">Если у ученика подключён Telegram, ему придёт сообщение, что задание изменено.</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={() => { setEditing(false); setTitle(hw.title); setInstructions(hw.instructions ?? ""); setDue(hw.dueDate ?? "") }}>Отмена</Button>
        <Button type="submit" size="sm" loading={pending}>Сохранить</Button>
      </div>
    </form>
  )
}
