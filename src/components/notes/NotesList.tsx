"use client"

import { useState } from "react"
import { toast } from "sonner"
import { FileText, Trash2, Pencil, Plus, X, Check, User } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

type Student = { id: string; firstName: string; lastName: string }

type Note = {
  id: string
  title: string | null
  content: string
  type: string
  tags: string[]
  createdAt: string
  studentId: string | null
  student: { firstName: string; lastName: string } | null
}

const TYPE_LABELS: Record<string, string> = {
  TEACHER_PRIVATE: "Личная",
  STUDENT_PRIVATE: "Личная ученика",
  SHARED: "Общая (видит ученик)",
  POST_LESSON: "После урока (видит ученик)",
}

const TYPE_COLORS: Record<string, string> = {
  TEACHER_PRIVATE: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400",
  STUDENT_PRIVATE: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  SHARED: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  POST_LESSON: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
}

type Props = {
  initialNotes: Note[]
  students: Student[]
}

export function NotesList({ initialNotes, students }: Props) {
  const [notes, setNotes] = useState(initialNotes)
  const [filterStudent, setFilterStudent] = useState<string>("all")
  const [filterType, setFilterType] = useState<string>("all")
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  // Form state
  const [title, setTitle] = useState("")
  const [content, setContent] = useState("")
  const [noteType, setNoteType] = useState("TEACHER_PRIVATE")
  const [noteStudentId, setNoteStudentId] = useState("")
  const [saving, setSaving] = useState(false)

  const filtered = notes.filter((n) => {
    if (filterStudent !== "all" && n.studentId !== filterStudent) return false
    if (filterType !== "all" && n.type !== filterType) return false
    return true
  })

  async function saveNote() {
    if (!content.trim()) return toast.error("Введите текст заметки")
    setSaving(true)
    try {
      if (editingId) {
        const res = await fetch(`/api/notes/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: title || null, content }),
        })
        if (!res.ok) throw new Error()
        setNotes((prev) =>
          prev.map((n) => (n.id === editingId ? { ...n, title: title || null, content } : n))
        )
        toast.success("Заметка обновлена")
      } else {
        const res = await fetch("/api/notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: title || null, content, studentId: noteStudentId || null, type: noteType }),
        })
        if (!res.ok) throw new Error()
        const { note } = await res.json()
        setNotes((prev) => [note, ...prev])
        toast.success("Заметка создана")
      }
      resetForm()
    } catch {
      toast.error("Ошибка сохранения")
    } finally {
      setSaving(false)
    }
  }

  function resetForm() {
    setTitle("")
    setContent("")
    setNoteType("TEACHER_PRIVATE")
    setNoteStudentId("")
    setShowForm(false)
    setEditingId(null)
  }

  function startEdit(note: Note) {
    setEditingId(note.id)
    setTitle(note.title ?? "")
    setContent(note.content)
    setNoteType(note.type)
    setNoteStudentId(note.studentId ?? "")
    setShowForm(true)
  }

  async function deleteNote(id: string) {
    if (!confirm("Удалить заметку?")) return
    try {
      await fetch(`/api/notes/${id}`, { method: "DELETE" })
      setNotes((prev) => prev.filter((n) => n.id !== id))
      toast.success("Удалено")
    } catch {
      toast.error("Ошибка")
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Заметки</h1>
          <p className="text-muted-foreground text-sm mt-1">Личные заметки и записи после уроков</p>
        </div>
        <button
          onClick={() => { resetForm(); setShowForm(true) }}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          Новая заметка
        </button>
      </div>

      {/* New/Edit form */}
      {showForm && (
        <Card className="border-primary/30">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{editingId ? "Редактировать заметку" : "Новая заметка"}</h2>
              <button aria-label="Закрыть" onClick={resetForm}><X className="h-4 w-4 text-muted-foreground" /></button>
            </div>
            <input
              className="w-full border rounded-lg px-3 py-2 text-sm bg-background"
              placeholder="Заголовок (необязательно)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <textarea
              className="w-full border rounded-lg px-3 py-2 text-sm bg-background min-h-[120px] resize-none"
              placeholder="Текст заметки..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
            {!editingId && (
              <div className="flex gap-3">
                <select
                  className="flex-1 border rounded-lg px-3 py-2 text-sm bg-background"
                  aria-label="Тип заметки"
                  value={noteType}
                  onChange={(e) => setNoteType(e.target.value)}
                >
                  {Object.entries(TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                <select
                  className="flex-1 border rounded-lg px-3 py-2 text-sm bg-background"
                  aria-label="Ученик"
                  value={noteStudentId}
                  onChange={(e) => setNoteStudentId(e.target.value)}
                >
                  <option value="">Без ученика</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button onClick={resetForm} className="px-3 py-1.5 text-sm border rounded-lg hover:bg-muted">
                Отмена
              </button>
              <button
                onClick={saveNote}
                disabled={saving}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {saving ? "Сохранение..." : "Сохранить"}
              </button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <select
          className="border rounded-lg px-3 py-1.5 text-sm bg-background"
          aria-label="Ученик"
          value={filterStudent}
          onChange={(e) => setFilterStudent(e.target.value)}
        >
          <option value="all">Все ученики</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>
          ))}
        </select>
        <select
          className="border rounded-lg px-3 py-1.5 text-sm bg-background"
          aria-label="Тип заметки"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
        >
          <option value="all">Все типы</option>
          {Object.entries(TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>

      {/* Notes list */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <FileText className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p>Заметок нет</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((note) => (
            <Card key={note.id} className="group">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    {note.title && (
                      <p className="font-medium text-sm truncate">{note.title}</p>
                    )}
                    <p className="text-sm text-muted-foreground line-clamp-3">{note.content}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_COLORS[note.type]}`}>
                    {TYPE_LABELS[note.type]}
                  </span>
                  {note.student && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <User className="h-3 w-3" />
                      {note.student.firstName} {note.student.lastName}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground ms-auto">
                    {new Date(note.createdAt).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
                  </span>
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => startEdit(note)}
                    className="text-xs flex items-center gap-1 px-2 py-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                  >
                    <Pencil className="h-3 w-3" /> Ред.
                  </button>
                  <button
                    onClick={() => deleteNote(note.id)}
                    className="text-xs flex items-center gap-1 px-2 py-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3 w-3" /> Удалить
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
