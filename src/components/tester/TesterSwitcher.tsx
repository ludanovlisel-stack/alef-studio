"use client"

import { useState } from "react"
import { signIn } from "next-auth/react"
import { toast } from "sonner"
import { ChevronDown, FlaskConical, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { switchTesterCabinet } from "@/server/actions/tester"
import type { SandboxCabinet } from "@/server/services/tester-access"

/**
 * Tester only: a small panel in the corner to jump between the test teacher and the test students
 * in the same window, no passwords and no links. Plain button labels, so an AI assistant can use it too.
 */
export function TesterSwitcher({ cabinets, currentId }: { cabinets: SandboxCabinet[]; currentId: string }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const current = cabinets.find((c) => c.userId === currentId)

  async function go(c: SandboxCabinet) {
    if (c.userId === currentId || busy) return
    setBusy(c.userId)
    const res = await switchTesterCabinet(c.userId)
    if (!res.success) {
      setBusy(null)
      toast.error(res.error)
      return
    }
    const signed = await signIn("tester-switch", { token: res.token, redirect: false })
    if (!signed?.ok || signed.error) {
      setBusy(null)
      toast.error("Не получилось переключиться — попробуйте ещё раз")
      return
    }
    // A full load, so the whole site picks up the new cabinet
    window.location.assign(res.path)
  }

  return (
    <div className="fixed bottom-[84px] left-3 z-[45] lg:bottom-4" data-testid="tester-switcher">
      {open && (
        <div
          role="menu"
          aria-label="Переключить кабинет"
          className="mb-2 w-[260px] rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.96)] p-2 text-[#fff5e5] shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl"
        >
          <p className="px-2 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#dfbd91]">Переключить кабинет</p>
          {cabinets.map((c) => {
            const active = c.userId === currentId
            return (
              <button
                key={c.userId}
                type="button"
                role="menuitem"
                onClick={() => void go(c)}
                disabled={!!busy}
                aria-current={active ? "true" : undefined}
                aria-label={`Переключиться: ${c.label} (${c.hint})`}
                data-testid={`tester-switch-${c.role === "TEACHER" ? "teacher" : c.label}`}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors disabled:cursor-wait",
                  active ? "bg-[rgba(223,189,145,0.2)]" : "hover:bg-[rgba(246,230,204,0.1)]",
                )}
              >
                <span>
                  <span className="font-semibold">{c.label}</span>
                  <span className="ms-1.5 text-xs text-[#f6e6cc]/70">{c.hint}</span>
                </span>
                {busy === c.userId ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : active ? <span className="text-xs text-[#dfbd91]">сейчас</span> : null}
              </button>
            )
          })}
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Тестовый режим: переключить кабинет"
        data-testid="tester-switcher-toggle"
        className="flex items-center gap-2 rounded-full border border-[rgba(246,230,204,0.3)] bg-[rgba(4,31,36,0.92)] px-3.5 py-2 text-sm font-medium text-[#fff5e5] shadow-[0_8px_28px_rgba(0,0,0,0.4)] backdrop-blur-xl hover:bg-[rgba(11,60,64,0.95)]"
      >
        <FlaskConical className="h-4 w-4 text-[#dfbd91]" />
        Тест: {current?.label ?? "кабинет"}
        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
      </button>
    </div>
  )
}
