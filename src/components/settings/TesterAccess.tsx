"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { FlaskConical, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { closeTesterAccess, saveTesterAccess } from "@/server/actions/tester"
import { fieldClass } from "@/components/ui/input"

/** «Доступ для тестировщика»: the teacher types the tester's email and password herself */
export function TesterAccess({ current }: { current: { email: string; active: boolean } | null }) {
  const router = useRouter()
  const [email, setEmail] = useState(current?.email ?? "")
  const [password, setPassword] = useState("")
  const [pending, startTransition] = useTransition()

  function save(e: React.FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      const res = await saveTesterAccess(email, password)
      if (res.success) {
        toast.success(res.copied ? `Доступ готов. В демо-кабинет скопировано уроков: ${res.copied}` : "Доступ готов")
        setPassword("")
        router.refresh()
      } else toast.error(res.error)
    })
  }

  function close() {
    if (!window.confirm("Закрыть вход тестировщику? Тестовые ученики и уроки останутся, вход можно открыть снова.")) return
    startTransition(async () => {
      const res = await closeTesterAccess()
      if (res.success) { toast.success("Вход тестировщику закрыт"); router.refresh() }
      else toast.error(res.error)
    })
  }

  const field = `${fieldClass} py-2.5`

  return (
    <section className="mt-8 p-5 bg-card border border-border rounded-xl space-y-4">
      <div className="flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
          <FlaskConical className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="font-medium text-foreground">Доступ для тестировщика</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Отдельный демо-кабинет преподавателя с тестовыми учениками: взрослый, дети 6–8 лет (не читает и читает) и ребёнок 9–12 лет.
            Между кабинетами учителя и учеников тестировщик переключается кнопкой «Тест» в левом нижнем углу — без паролей и ссылок. Ваших настоящих учеников, сообщений и заявок там не видно,
            а общие материалы (детские уроки, миссии, курсы, YAEL) там только для просмотра.
          </p>
          {current && (
            <p className="text-sm mt-2">
              {current.active
                ? <>Вход открыт для <b>{current.email}</b></>
                : <>Вход для <b>{current.email}</b> закрыт</>}
            </p>
          )}
        </div>
      </div>

      <form onSubmit={save} className="space-y-3">
        <input className={field} type="email" autoComplete="off" placeholder="Почта тестировщика" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className={field} type="password" autoComplete="new-password" placeholder={current ? "Новый пароль (не короче 8 символов)" : "Пароль (не короче 8 символов)"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="w-4 h-4 me-2 animate-spin" />}
            {current ? "Сохранить и открыть вход" : "Создать доступ"}
          </Button>
          {current?.active && (
            <Button type="button" variant="outline" onClick={close} disabled={pending}>Закрыть вход</Button>
          )}
        </div>
      </form>
    </section>
  )
}
