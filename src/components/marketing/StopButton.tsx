"use client"

import { useTransition } from "react"
import { toast } from "sonner"
import { OctagonX, Play } from "lucide-react"
import { Button } from "@/components/ui/button"
import { setMarketingStopped } from "@/server/actions/marketing"

/** «Остановить все автоматизации» — always visible at the top of the section */
export function StopButton({ stopped }: { stopped: boolean }) {
  const [pending, start] = useTransition()
  function toggle() {
    if (!stopped && !confirm("Остановить все автоматизации? ИИ, очередь и автопубликация встанут на паузу, пока вы не включите их снова.")) return
    start(async () => {
      const res = await setMarketingStopped(!stopped)
      if (res.success) toast.success(res.message)
      else toast.error(res.error)
    })
  }
  return stopped ? (
    <Button variant="success" size="sm" onClick={toggle} loading={pending}><Play /> Включить автоматизации</Button>
  ) : (
    <Button variant="destructive" size="sm" onClick={toggle} loading={pending}><OctagonX /> Остановить все автоматизации</Button>
  )
}
