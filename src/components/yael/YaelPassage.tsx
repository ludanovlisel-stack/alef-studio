import { cn } from "@/lib/utils"
import { passageLines } from "@/lib/yael"

/**
 * A reading passage as in the exam booklet: each stored line on its own row, numbered (1), (5), (10)…
 * so questions like «בשורה 10 כתוב…» point to the right place.
 */
export function YaelPassage({ text, className }: { text: string; className?: string }) {
  const lines = passageLines(text)
  return (
    <div dir="rtl" className={cn("font-hebrew text-ink", className)}>
      {lines.map((line, i) => {
        const n = i + 1
        return (
          <div key={i} className="flex gap-3">
            {/* Every line is numbered: on a narrow screen a line wraps, and the number shows where it starts */}
            <span className={cn("w-8 shrink-0 select-none pt-[0.2em] text-end font-sans text-[0.7em] tabular-nums",
              n === 1 || n % 5 === 0 ? "font-semibold text-ink-2" : "text-ink-3/60")}>
              {n === 1 || n % 5 === 0 ? `(${n})` : n}
            </span>
            <span className="min-w-0 flex-1">{line}</span>
          </div>
        )
      })}
    </div>
  )
}
