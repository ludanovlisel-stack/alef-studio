"use client"

import { PASSWORD_MIN } from "@/lib/password"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { resetPasswordWithToken } from "@/server/actions/password-reset"

export function ResetForm({ token }: { token: string }) {
  const router = useRouter()
  const [password, setPassword] = useState("")
  const [repeat, setRepeat] = useState("")
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (password.trim().length < PASSWORD_MIN) return toast.error(`Пароль — минимум ${PASSWORD_MIN} символов`)
    if (password !== repeat) return toast.error("Пароли не совпадают")
    setLoading(true)
    const res = await resetPasswordWithToken(token, password).catch(() => ({ success: false as const, error: "Не получилось. Попробуйте ещё раз." }))
    setLoading(false)
    if (!res.success) return toast.error(res.error)
    toast.success("Пароль изменён. Войдите с новым паролем.")
    router.push("/login")
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="password" className="text-lx-cream">Новый пароль</Label>
        <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
          required minLength={PASSWORD_MIN} autoComplete="new-password" className="h-12 text-[15px]" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="repeat" className="text-lx-cream">Повторите пароль</Label>
        <Input id="repeat" type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)}
          required minLength={PASSWORD_MIN} autoComplete="new-password" className="h-12 text-[15px]" />
      </div>
      <Button type="submit" size="xl" className="w-full" loading={loading} paw>Сохранить пароль</Button>
    </form>
  )
}
