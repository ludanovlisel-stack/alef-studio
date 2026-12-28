"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { CABINETS, type Cabinet } from "@/lib/student-cabinet"
import { setStudentCabinet } from "@/server/actions/kids"

/** Student page: which cabinet the student sees, by age */
export function CabinetPicker({ studentId, cabinet }: { studentId: string; cabinet: Cabinet }) {
  const router = useRouter()
  const [now, setNow] = useState<Cabinet>(cabinet)
  const [pending, start] = useTransition()
  function choose(next: Cabinet) {
    if (next === now) return
    start(async () => {
      const res = await setStudentCabinet(studentId, next)
      if (!res.success) { toast.error(res.error ?? "Не удалось сохранить"); return }
      setNow(next)
      toast.success(`Кабинет: ${CABINETS.find((c) => c.key === next)?.label}`)
      router.refresh()
    })
  }
  return (
    <div>
      <div role="group" aria-label="Кабинет ученика" className="flex flex-wrap gap-2">
        {CABINETS.map((c) => (
          <button key={c.key} type="button" aria-pressed={now === c.key} disabled={pending} onClick={() => choose(c.key)}
            className={cn("inline-flex min-h-11 items-center rounded-full border px-4 text-small font-medium disabled:opacity-60",
              now === c.key ? "border-lx-sand bg-lx-sand text-lx-on-sand" : "border-line text-foreground hover:bg-neutral-soft")}>
            {c.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-label text-muted-foreground" aria-live="polite">{CABINETS.find((c) => c.key === now)?.hint}</p>
    </div>
  )
}
