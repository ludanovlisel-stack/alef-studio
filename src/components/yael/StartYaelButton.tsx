"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { startYaelExam } from "@/server/actions/yael"

/** Picks a test the student hasn't taken yet (the server decides) and opens it */
export function StartYaelButton() {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => {
        const res = await startYaelExam()
        if (!res.success) { toast.error(res.error); return }
        router.push(`/student/yael/${res.data.testId}`)
      })}
      className="ds-press mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-medium text-ink hover:bg-white/90 disabled:opacity-70"
    >
      {pending && <Loader2 className="h-4 w-4 animate-spin" />} Начать новый экзамен ▶
    </button>
  )
}
