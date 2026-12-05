import { AuthShell } from "../AuthShell"
import { ForgotForm } from "./ForgotForm"

export const metadata = { title: "Забыли пароль" }

export default function ForgotPasswordPage() {
  return (
    <AuthShell eyebrow="Личный кабинет" title="Забыли пароль?" subtitle="Введите email, с которым входите на сайт. Мы пришлём ссылку для нового пароля в Telegram.">
      <ForgotForm />
    </AuthShell>
  )
}
