import Link from "next/link"
import { AuthShell } from "../AuthShell"
import { ResetForm } from "./ResetForm"
import { checkResetToken } from "@/server/actions/password-reset"

export const dynamic = "force-dynamic"
export const metadata = { title: "Новый пароль" }

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams
  const valid = await checkResetToken(token).catch(() => false)
  if (!valid) {
    return (
      <AuthShell eyebrow="Новый пароль" title="Ссылка не действует" subtitle="Ссылка устарела (она действует 1 час) или уже использована.">
        <Link href="/forgot-password" className="lx-btn-sand inline-flex h-12 items-center rounded-full px-6 text-[15px] font-semibold" data-paw>
          Попросить новую ссылку
        </Link>
      </AuthShell>
    )
  }
  return (
    <AuthShell eyebrow="Новый пароль" title="Придумайте новый пароль" subtitle="Не меньше 8 символов. Потом войдите с ним на сайт.">
      <ResetForm token={token} />
    </AuthShell>
  )
}
