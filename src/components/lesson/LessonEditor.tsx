"use client"

import { useEditor, EditorContent } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Placeholder from "@tiptap/extension-placeholder"
import Underline from "@tiptap/extension-underline"
import TextAlign from "@tiptap/extension-text-align"
import Highlight from "@tiptap/extension-highlight"
import { TextStyle } from "@tiptap/extension-text-style"
import Color from "@tiptap/extension-color"
import CharacterCount from "@tiptap/extension-character-count"
import { useCallback, useEffect, useRef } from "react"
import { saveLesson } from "@/server/actions/lessons"
import { toast } from "sonner"
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough,
  AlignLeft, AlignCenter, AlignRight,
  List, ListOrdered, Quote,
  Heading1, Heading2, Heading3,
  Highlighter, Undo, Redo, Save
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface LessonEditorProps {
  lessonId: string
  initialContent?: object | null
  lessonTitle: string
  lessonLevel: string
  durationMinutes: number
  tags: string[]
  titleHe?: string | null
  descriptionRu?: string | null
  readOnly?: boolean
}

export default function LessonEditor({
  lessonId,
  initialContent,
  lessonTitle,
  lessonLevel,
  durationMinutes,
  tags,
  titleHe,
  descriptionRu,
  readOnly = false,
}: LessonEditorProps) {
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isSavingRef = useRef(false)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Placeholder.configure({
        placeholder: "Начните писать содержание урока...\n\nИспользуйте заголовки для структуры урока, блоки цитат для важных правил иврита.",
      }),
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Highlight.configure({ multicolor: true }),
      TextStyle,
      Color,
      CharacterCount,
    ],
    content: initialContent as never || "",
    editable: !readOnly,
    editorProps: {
      attributes: {
        class: "prose prose-sm max-w-none focus:outline-none min-h-[400px] p-4",
      },
    },
    onUpdate: ({ editor: e }) => {
      if (readOnly) return
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      saveTimerRef.current = setTimeout(() => {
        handleAutosave(e.getJSON())
      }, 2000)
    },
  })

  const handleAutosave = useCallback(
    async (content: object) => {
      if (isSavingRef.current) return
      isSavingRef.current = true
      try {
        await saveLesson({
          lessonId,
          titleRu: lessonTitle,
          titleHe: titleHe ?? undefined,
          descriptionRu: descriptionRu ?? undefined,
          level: lessonLevel as never,
          durationMinutes,
          tags,
          content,
        })
      } catch {
        // silent autosave failure
      } finally {
        isSavingRef.current = false
      }
    },
    [lessonId, lessonTitle, lessonLevel, durationMinutes, tags, titleHe, descriptionRu]
  )

  const handleManualSave = useCallback(async () => {
    if (!editor) return
    const content = editor.getJSON()
    const result = await saveLesson({
      lessonId,
      titleRu: lessonTitle,
      titleHe: titleHe ?? undefined,
      descriptionRu: descriptionRu ?? undefined,
      level: lessonLevel as never,
      durationMinutes,
      tags,
      content,
    })
    if (result.success) {
      toast.success("Урок сохранён")
    } else {
      toast.error(result.error ?? "Ошибка сохранения")
    }
  }, [editor, lessonId, lessonTitle, lessonLevel, durationMinutes, tags, titleHe, descriptionRu])

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    }
  }, [])

  if (!editor) return null

  const ToolbarButton = ({
    onClick,
    active,
    disabled,
    title,
    children,
  }: {
    onClick: () => void
    active?: boolean
    disabled?: boolean
    title: string
    children: React.ReactNode
  }) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={cn(
        "p-1.5 rounded text-small transition-colors",
        active
          ? "bg-primary/10 text-primary"
          : "text-muted-foreground hover:text-foreground hover:bg-accent",
        disabled && "opacity-40 cursor-not-allowed"
      )}
    >
      {children}
    </button>
  )

  const Divider = () => <div className="w-px h-5 bg-border mx-1" />

  return (
    <div className="border border-border rounded-chip overflow-hidden bg-card">
      {!readOnly && (
        <div className="flex items-center gap-0.5 px-3 py-2 border-b border-border bg-muted/30 flex-wrap">
          {/* Undo / Redo */}
          <ToolbarButton
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            title="Отменить (Ctrl+Z)"
          >
            <Undo className="w-4 h-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            title="Повторить (Ctrl+Y)"
          >
            <Redo className="w-4 h-4" />
          </ToolbarButton>

          <Divider />

          {/* Headings */}
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            active={editor.isActive("heading", { level: 1 })}
            title="Заголовок 1"
          >
            <Heading1 className="w-4 h-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            active={editor.isActive("heading", { level: 2 })}
            title="Заголовок 2"
          >
            <Heading2 className="w-4 h-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            active={editor.isActive("heading", { level: 3 })}
            title="Заголовок 3"
          >
            <Heading3 className="w-4 h-4" />
          </ToolbarButton>

          <Divider />

          {/* Text formatting */}
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBold().run()}
            active={editor.isActive("bold")}
            title="Жирный (Ctrl+B)"
          >
            <Bold className="w-4 h-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleItalic().run()}
            active={editor.isActive("italic")}
            title="Курсив (Ctrl+I)"
          >
            <Italic className="w-4 h-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            active={editor.isActive("underline")}
            title="Подчёркнутый (Ctrl+U)"
          >
            <UnderlineIcon className="w-4 h-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleStrike().run()}
            active={editor.isActive("strike")}
            title="Зачёркнутый"
          >
            <Strikethrough className="w-4 h-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleHighlight().run()}
            active={editor.isActive("highlight")}
            title="Выделить"
          >
            <Highlighter className="w-4 h-4" />
          </ToolbarButton>

          <Divider />

          {/* Alignment */}
          <ToolbarButton
            onClick={() => editor.chain().focus().setTextAlign("left").run()}
            active={editor.isActive({ textAlign: "left" })}
            title="По левому краю"
          >
            <AlignLeft className="w-4 h-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().setTextAlign("center").run()}
            active={editor.isActive({ textAlign: "center" })}
            title="По центру"
          >
            <AlignCenter className="w-4 h-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().setTextAlign("right").run()}
            active={editor.isActive({ textAlign: "right" })}
            title="По правому краю (для иврита)"
          >
            <AlignRight className="w-4 h-4" />
          </ToolbarButton>

          <Divider />

          {/* Lists */}
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            active={editor.isActive("bulletList")}
            title="Маркированный список"
          >
            <List className="w-4 h-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            active={editor.isActive("orderedList")}
            title="Нумерованный список"
          >
            <ListOrdered className="w-4 h-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            active={editor.isActive("blockquote")}
            title="Цитата / важное правило"
          >
            <Quote className="w-4 h-4" />
          </ToolbarButton>

          <Divider />

          {/* Save */}
          <Button size="sm" variant="ghost" onClick={handleManualSave} className="ms-auto">
            <Save className="w-4 h-4 me-1.5" />
            Сохранить
          </Button>
        </div>
      )}

      <EditorContent editor={editor} />

      {!readOnly && (
        <div className="px-4 py-2 border-t border-border bg-muted/20 flex items-center gap-4 text-label text-muted-foreground">
          <span>{editor.storage.characterCount?.characters?.() ?? 0} символов</span>
          <span>{editor.storage.characterCount?.words?.() ?? 0} слов</span>
          <span className="ms-auto">Автосохранение включено</span>
        </div>
      )}
    </div>
  )
}
