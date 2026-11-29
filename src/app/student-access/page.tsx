"use client"

import { useEffect, useState, Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { signIn } from "next-auth/react"
import { Loader2, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import Link from "next/link"

function StudentAccessContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = searchParams.get("token")
    if (!token) {
      setError("Недействительная ссылка — токен отсутствует")
      setLoading(false)
      return
    }

    signIn("impersonate", { token, redirect: false }).then((result) => {
      if (result?.ok) {
        router.replace("/student")
      } else {
        setError("Ссылка недействительна или истекла (токен действует 15 минут)")
        setLoading(false)
      }
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-violet-500" />
        <p className="text-sm text-muted-foreground">Входим в кабинет ученика…</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background px-4">
      <div className="text-center space-y-3 max-w-sm">
        <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto">
          <AlertCircle className="h-6 w-6 text-red-500" />
        </div>
        <h1 className="text-lg font-semibold">Не удалось войти</h1>
        <p className="text-sm text-muted-foreground">{error}</p>
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/teacher">Вернуться в кабинет учителя</Link>
        </Button>
      </div>
    </div>
  )
}

export default function StudentAccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background">
          <Loader2 className="h-8 w-8 animate-spin text-violet-500" />
          <p className="text-sm text-muted-foreground">Загрузка…</p>
        </div>
      }
    >
      <StudentAccessContent />
    </Suspense>
  )
}
