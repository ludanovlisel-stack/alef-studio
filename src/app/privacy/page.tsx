import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { Logo } from "@/components/brand/Logo"
import { SceneBackdrop } from "@/components/brand/SceneBackdrop"

export const metadata = {
  title: "Политика конфиденциальности",
  description: "Какие данные собирает студия иврита LexIvrit, зачем и как их защищает",
}

const UPDATED = "5 декабря 2026"

const sections: Array<{ title: string; body: React.ReactNode }> = [
  {
    title: "Кто отвечает за ваши данные",
    body: (
      <p>
        Сайт studiolexivrit.com принадлежит студии иврита LexIvrit (Израиль), преподаватель — Лисэль.
        По любым вопросам о данных пишите через{" "}
        <Link href="/#contact" className="text-lx-sand underline underline-offset-2">форму на сайте</Link>{" "}
        или в мессенджер, указанный на странице входа.
      </p>
    ),
  },
  {
    title: "Какие данные мы собираем",
    body: (
      <ul className="list-disc space-y-2 ps-5">
        <li><b className="text-lx-text">Заявка на занятие:</b> имя, email, телефон или мессенджер, уровень иврита и цели, которые вы указали.</li>
        <li><b className="text-lx-text">Личный кабинет ученика:</b> имя, email, телефон, Telegram и WhatsApp, возраст, страна, цели обучения; для детей — имя и контакт родителя.</li>
        <li><b className="text-lx-text">Учебные данные:</b> пройденные уроки, ответы на упражнения и тесты, домашние задания, фото, файлы и голосовые сообщения, которые вы отправляете, переписка с преподавателем, расписание уроков.</li>
        <li><b className="text-lx-text">Покупка занятий:</b> выбранный тариф и отметка о согласии с условиями покупки — дата, время и IP-адрес. Данные карты вы вводите на странице оплаты Morning: сайт их не получает и не хранит.</li>
        <li><b className="text-lx-text">Технические данные:</b> cookie входа — только чтобы вы оставались в кабинете. Рекламы, рекламных cookie и сторонних счётчиков посещений на сайте нет.</li>
      </ul>
    ),
  },
  {
    title: "Зачем они нужны",
    body: (
      <ul className="list-disc space-y-2 ps-5">
        <li>связаться с вами по заявке и договориться о пробном занятии;</li>
        <li>вести занятия: составить программу, проверять задания, следить за прогрессом;</li>
        <li>оформить покупку занятий и проверить оплату;</li>
        <li>планировать уроки и присылать напоминания и уведомления (в Telegram — только если вы сами подключили бота сайта).</li>
      </ul>
    ),
  },
  {
    title: "Кому передаются данные",
    body: (
      <>
        <p>Мы не продаём и не передаём ваши данные для рекламы. Чтобы сайт работал, используются технические сервисы:</p>
        <ul className="mt-2 list-disc space-y-2 ps-5">
          <li><b className="text-lx-text">Vercel</b> — работа сайта и хранение файлов, которые вы отправляете;</li>
          <li><b className="text-lx-text">Supabase</b> — база данных сайта;</li>
          <li><b className="text-lx-text">Google Календарь</b> — расписание уроков преподавателя;</li>
          <li><b className="text-lx-text">Morning (חשבונית ירוקה) и Grow</b> — приём оплаты картой и квитанции; имя, email и данные платежа вы вводите на их странице оплаты;</li>
          <li><b className="text-lx-text">Telegram</b> — уведомления, если вы подключили бота;</li>
          <li><b className="text-lx-text">OpenAI и Anthropic</b> — помощники на основе ИИ, с которыми преподаватель готовит учебные материалы и тесты. Им передаётся только учебная информация (уровень, цели, тексты заданий), без ваших контактов. В упражнениях на произношение запись вашего голоса отправляется в OpenAI, чтобы распознать сказанное; на сайте записи не сохраняются.</li>
        </ul>
        <p className="mt-2">Серверы этих сервисов могут находиться за пределами Израиля.</p>
      </>
    ),
  },
  {
    title: "Кто видит ваши материалы",
    body: (
      <p>
        Ваши ответы, домашние задания, файлы, голосовые и сообщения видите только вы и ваш преподаватель.
        Вход в кабинет — по паролю; пароли хранятся в зашифрованном виде, и никто, включая преподавателя, не может их прочитать.
      </p>
    ),
  },
  {
    title: "Дети",
    body: (
      <p>
        Кабинет для ребёнка создаётся по просьбе родителя. Родитель может в любой момент попросить показать, исправить или удалить данные ребёнка.
      </p>
    ),
  },
  {
    title: "Сколько мы храним данные",
    body: (
      <p>
        Пока они нужны для занятий. Когда обучение закончилось, вы можете попросить удалить ваш кабинет и все данные — мы это сделаем.
        Файлы, которые вы начали загружать, но так и не отправили, удаляются автоматически через сутки.
      </p>
    ),
  },
  {
    title: "Ваши права",
    body: (
      <p>
        По израильскому закону о защите частной жизни (חוק הגנת הפרטיות) вы можете узнать, какие данные о вас хранятся, попросить их исправить или удалить.
        Имя, телефон, мессенджеры и цели вы можете изменить и сами — в кабинете, в разделе «Настройки».
      </p>
    ),
  },
  {
    title: "Изменения",
    body: <p>Если политика изменится, новая версия появится на этой странице с новой датой.</p>,
  },
]

export default function PrivacyPage() {
  return (
    <div className="relative min-h-dvh text-lx-text">
      <SceneBackdrop variant="app" />
      <header className="relative z-10 flex items-center justify-between px-4 py-4 sm:px-8 sm:py-6">
        <Logo />
        <Link href="/" className="lx-btn-ghost inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm">
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" /> На главную
        </Link>
      </header>
      <main className="relative z-10 mx-auto max-w-[820px] px-4 pb-16 sm:px-8">
        <article className="lx-glass lx-rim p-6 sm:p-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-lx-sand">LexIvrit · Студия иврита</p>
          <h1 className="mt-2 text-h2 leading-tight text-lx-text break-words hyphens-manual sm:hyphens-none sm:text-[44px]">Политика конфи&shy;ден&shy;ци&shy;аль&shy;но&shy;сти</h1>
          <p className="mt-2 text-sm text-lx-muted">Обновлено: {UPDATED}</p>
          <div className="mt-8 space-y-7 text-[15.5px] leading-relaxed text-lx-muted">
            {sections.map((s) => (
              <section key={s.title}>
                <h2 className="mb-2 text-[24px] text-lx-text">{s.title}</h2>
                {s.body}
              </section>
            ))}
          </div>
        </article>
      </main>
    </div>
  )
}
