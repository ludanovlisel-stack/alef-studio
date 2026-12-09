import { cn } from "@/lib/utils"

/** One answer option of a choice exercise, in the LexIvrit glass style */
export function choiceClass(s: { selected: boolean; correct?: boolean; missed?: boolean; wrong?: boolean; locked: boolean }) {
  const result = s.correct || s.missed || s.wrong
  return cn(
    "flex w-full items-center gap-3 rounded-full border px-4 py-3 text-start text-body transition-all duration-150",
    s.correct && "border-lx-glow/75 bg-lx-teal/38 text-lx-text shadow-[0_0_18px_rgba(131,198,190,0.25)]",
    s.missed && "border-lx-glow/50 bg-lx-teal/16 text-lx-text",
    s.wrong && "border-lx-coral/75 bg-lx-coral/16 text-lx-text",
    !result && s.selected && "lx-btn-sand font-semibold",
    !result && !s.selected && "border-lx-cream/18 bg-lx-deep/42 text-lx-text hover:border-lx-cream/42 hover:bg-lx-cream/6",
    s.locked && "cursor-default",
  )
}

/** The round (single) or square (multiple) mark at the start of an option */
export function choiceMarkClass(selected: boolean, square = false) {
  return cn(
    "flex h-5 w-5 shrink-0 items-center justify-center border",
    square ? "rounded-chip" : "rounded-full",
    selected ? "border-lx-on-sand bg-lx-on-sand text-lx-sand" : "border-lx-cream/45",
  )
}
