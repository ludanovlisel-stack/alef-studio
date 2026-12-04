import { cn } from "@/lib/utils"

/** One answer option of a choice exercise, in the LexIvrit glass style */
export function choiceClass(s: { selected: boolean; correct?: boolean; missed?: boolean; wrong?: boolean; locked: boolean }) {
  const result = s.correct || s.missed || s.wrong
  return cn(
    "flex w-full items-center gap-3 rounded-full border px-4 py-3 text-start text-[15px] transition-all duration-150",
    s.correct && "border-[rgba(131,198,190,0.75)] bg-[rgba(40,124,121,0.38)] text-lx-text shadow-[0_0_18px_rgba(131,198,190,0.25)]",
    s.missed && "border-[rgba(131,198,190,0.5)] bg-[rgba(40,124,121,0.16)] text-lx-text",
    s.wrong && "border-[rgba(216,148,137,0.75)] bg-[rgba(216,148,137,0.16)] text-lx-text",
    !result && s.selected && "lx-btn-sand font-semibold",
    !result && !s.selected && "border-[rgba(246,230,204,0.18)] bg-[rgba(4,31,36,0.42)] text-lx-text hover:border-[rgba(246,230,204,0.42)] hover:bg-[rgba(246,230,204,0.06)]",
    s.locked && "cursor-default",
  )
}

/** The round (single) or square (multiple) mark at the start of an option */
export function choiceMarkClass(selected: boolean, square = false) {
  return cn(
    "flex h-5 w-5 shrink-0 items-center justify-center border",
    square ? "rounded-md" : "rounded-full",
    selected ? "border-[#173c3a] bg-[#173c3a] text-lx-sand" : "border-[rgba(246,230,204,0.45)]",
  )
}
