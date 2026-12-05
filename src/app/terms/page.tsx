import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { Logo } from "@/components/brand/Logo"
import { SceneBackdrop } from "@/components/brand/SceneBackdrop"

export const metadata = {
  title: "Условия покупки",
  description: "Цены, оплата, отмена уроков и возврат денег в студии иврита LexIvrit",
}

const UPDATED = "5 декабря 2026"

const sections: Array<{ title: string; body: React.ReactNode }> = [
  {
    title: "Кто оказывает услуги",
    body: (
      <>
        <p>
          Студия иврита LexIvrit (сайт studiolexivrit.com), преподаватель — Лисэль.
        </p>
        <ul className="mt-2 list-disc space-y-1 ps-5">
          <li>Бизнес: LexIvrit, <span lang="he">עוסק פטור</span></li>
          <li>Связь: телефон{" "}
            <a href="tel:+972549514610" className="text-lx-sand underline underline-offset-2" dir="ltr">054-951-4610</a>, а также{" "}
            <Link href="/#contact" className="text-lx-sand underline underline-offset-2">форма на сайте</Link>
          </li>
        </ul>
      </>
    ),
  },
  {
    title: "Какие услуги",
    body: (
      <ul className="list-disc space-y-2 ps-5">
        <li>Индивидуальные уроки иврита онлайн по видеосвязи, 60 минут. Ссылку на урок преподаватель присылает перед занятием.</li>
        <li>Личный кабинет на сайте на время обучения: материалы уроков, домашние задания, карточки, упражнения и запись на урок.</li>
        <li>Первое пробное занятие (45 минут) — бесплатно и ни к чему не обязывает.</li>
      </ul>
    ),
  },
  {
    title: "Цены",
    body: (
      <>
        <ul className="list-disc space-y-2 ps-5">
          <li><b className="text-lx-text">Разовое занятие</b> — 70 ₪.</li>
          <li><b className="text-lx-text">Пакет из 10 занятий</b> — 630 ₪, действует 3 месяца.</li>
          <li><b className="text-lx-text">Пакет из 20 занятий</b> — 1190 ₪, действует 6 месяцев.</li>
        </ul>
        <p className="mt-2">
          Цены указаны в шекелях. Студия — <span lang="he">עוסק פטור</span>, поэтому НДС (מע״מ) к ценам не добавляется.
        </p>
      </>
    ),
  },
  {
    title: "Оплата",
    body: (
      <ul className="list-disc space-y-2 ps-5">
        <li>Оплатить можно банковской картой на защищённой странице оплаты сервиса Morning (платёж проводит компания Grow): картой, через Bit, Apple Pay, Google Pay или PayPal.</li>
        <li>Данные карты вводятся только на странице оплаты: сайт студии их не получает и не хранит.</li>
        <li>Разовое занятие и пакеты оплачиваются заранее, до урока.</li>
        <li>Перед оплатой картой вы отмечаете на сайте согласие с этими условиями. Новому ученику личный кабинет создаётся сразу; оплату преподаватель проверяет вручную.</li>
        <li>После оплаты на ваш email приходит квитанция.</li>
      </ul>
    ),
  },
  {
    title: "Срок действия пакета",
    body: (
      <ul className="list-disc space-y-2 ps-5">
        <li>Срок действия пакета считается со дня оплаты.</li>
        <li>Уроки пакета, которые не были использованы до конца срока, сгорают.</li>
        <li>Пакет оформляется на одного ученика и не передаётся другому человеку.</li>
      </ul>
    ),
  },
  {
    title: "Запись, перенос и отмена урока",
    body: (
      <ul className="list-disc space-y-2 ps-5">
        <li>На урок можно записаться в личном кабинете или договориться о времени с преподавателем.</li>
        <li>Отменить или перенести урок можно не позже чем за 24 часа до начала — в личном кабинете или сообщением преподавателю. Такой урок не списывается.</li>
        <li>Если урок отменён позже чем за 24 часа или ученик не пришёл, урок сгорает — он считается проведённым.</li>
        <li>Если урок отменяет преподаватель или он не состоялся из-за проблем со связью на стороне преподавателя, урок не списывается: назначим другое время.</li>
      </ul>
    ),
  },
  {
    title: "Отказ от покупки и возврат денег",
    body: (
      <>
        <p>
          По израильскому закону о защите прав потребителя (חוק הגנת הצרכן) от покупки, сделанной через интернет, можно отказаться
          в течение 14 дней со дня оплаты — а также в других случаях и сроках, которые предусматривает закон.
        </p>
        <ul className="mt-2 list-disc space-y-2 ps-5">
          <li>Чтобы отказаться, напишите преподавателю: через форму на сайте, по email или в мессенджер.</li>
          <li>За уже проведённые уроки оплата не возвращается: они считаются по цене одного урока в вашем пакете.</li>
          <li>Из оставшейся суммы может удерживаться плата за отмену — 5% от цены покупки или 100 ₪, что меньше.</li>
          <li>Деньги возвращаются тем же способом, которым вы платили, в течение 14 дней после вашего сообщения.</li>
          <li>Позже 14 дней со дня оплаты деньги за пакет, в том числе за неиспользованные уроки, не возвращаются.</li>
        </ul>
      </>
    ),
  },
  {
    title: "Материалы уроков",
    body: (
      <p>
        Материалы в личном кабинете предназначены только для ваших занятий. Пожалуйста, не публикуйте и не передавайте их другим людям.
      </p>
    ),
  },
  {
    title: "Персональные данные",
    body: (
      <p>
        Как мы собираем и храним ваши данные, описано в{" "}
        <Link href="/privacy" className="text-lx-sand underline underline-offset-2">политике конфиденциальности</Link>.
      </p>
    ),
  },
  {
    title: "Вопросы и споры",
    body: (
      <p>
        Если что-то пошло не так, напишите преподавателю — постараемся решить вопрос быстро и по-доброму.
        К этим условиям применяется право Израиля.
      </p>
    ),
  },
  {
    title: "Изменения",
    body: (
      <p>
        Если условия изменятся, новая версия появится на этой странице с новой датой. Для уже оплаченных пакетов действуют условия на день оплаты.
      </p>
    ),
  },
]

export default function TermsPage() {
  return (
    <div className="relative min-h-dvh text-lx-text">
      <SceneBackdrop variant="app" />
      <header className="relative z-10 flex items-center justify-between px-4 py-4 sm:px-8 sm:py-6">
        <Logo />
        <Link href="/" className="lx-btn-ghost inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm">
          <ArrowLeft className="h-4 w-4" /> На главную
        </Link>
      </header>
      <main className="relative z-10 mx-auto max-w-[820px] px-4 pb-16 sm:px-8">
        <article className="lx-glass lx-rim p-6 sm:p-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-lx-sand">LexIvrit · Студия иврита</p>
          <h1 className="mt-2 text-[36px] leading-tight text-lx-text sm:text-[44px]">Условия покупки</h1>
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
