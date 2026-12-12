import Link from "next/link";
import { CARD_PAYMENT_ON, payPlan, type PayPlanKey } from "@/lib/payments";
import {
  CheckCircle2, ClipboardCheck, Layers, MessageCircle, MessagesSquare, NotebookPen, PlayCircle, Route, Sparkles, TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { SceneBackdrop } from "@/components/brand/SceneBackdrop";
import { Logo } from "@/components/brand/Logo";
import { Reveal } from "@/components/brand/Reveal";
import { type VignetteKind } from "@/components/brand/Illustrations";
import { JaffaWorld, type WorldContent, type WorldCourse, type WorldPrice } from "@/components/world/JaffaWorld";
import { GoalPrograms } from "@/components/home/GoalPrograms";
import { InquiryForm } from "@/components/home/InquiryForm";
import { SeaDepth } from "@/components/home/SeaDepth";
import "./home-glass.css";

// Everything said on this page must be true of the studio today: no invented reviews, numbers or features.
// The look is «warm academia»: deep emerald, candle-gold light, olive sprigs and Hebrew letters as ornament.

const adultCourses: Array<{ title: string; level: string; description: string; kind: VignetteKind; letter: string; features: string[] }> = [
  {
    title: "Иврит с нуля",
    level: "Уровень А0",
    description: "Алфавит, чтение и первые фразы — спокойно и по порядку.",
    kind: "arches",
    letter: "א",
    features: ["Алфавит и произношение", "Первые слова и фразы", "Простые диалоги", "Основы грамматики"],
  },
  {
    title: "Разговорный иврит",
    level: "Алеф — Бет",
    description: "Живой иврит для реальных ситуаций: быт, работа, общение.",
    kind: "stairs",
    letter: "ב",
    features: ["Повседневные диалоги", "Расширение словарного запаса", "Грамматические конструкции", "Разговорная практика"],
  },
  {
    title: "Подготовка к экзаменам",
    level: "Гимель — Хей",
    description: "Подготовка к YAEL / YAELNET: все форматы заданий в одном месте.",
    kind: "city",
    letter: "ג",
    features: ["Форматы YAEL / YAELNET", "Тренировочные тесты", "Академическая лексика", "Письменные задания"],
  },
];

/** The courses on the glass panel of the bookshop: the same directions as below, and the children's one */
const worldCourses: WorldCourse[] = [
  ...adultCourses.map(({ title, level, description, features }) => ({ title, level, description, features })),
  {
    title: "Иврит для детей",
    level: "от 6 лет",
    description: "Буквы, чтение по слогам и первые фразы — в игровой форме, с картинками и интерактивными заданиями.",
    features: ["Игровые уроки с картинками", "Интерактивные задания", "Свой детский кабинет", "Миссии-приключения для 9–12 лет"],
  },
];

// Only what the cabinet really has (checked against the student pages)
const platformFeatures: Array<{ title: string; text: string; icon: LucideIcon }> = [
  { title: "Индивидуальная программа", text: "Маршрут из ваших уроков: что пройдено и что дальше.", icon: Route },
  { title: "Интерактивные уроки", text: "Материал, слова урока и упражнения с автопроверкой.", icon: PlayCircle },
  { title: "Личный словарь", text: "Все слова из уроков на карточках для повторения.", icon: Layers },
  { title: "Практика", text: "Чтение, разговор, грамматика и мини-тесты между занятиями.", icon: Sparkles },
  { title: "Домашние задания", text: "Сдаются текстом, фото или голосовым; преподаватель проверяет и отвечает.", icon: ClipboardCheck },
  { title: "Прогресс", text: "Текущий уровень, пройденные уроки и проверенные задания.", icon: TrendingUp },
  { title: "Материалы и заметки", text: "Пройденное остаётся под рукой, свои заметки — к каждому уроку.", icon: NotebookPen },
  { title: "Связь с преподавателем", text: "Сообщения, календарь занятий и напоминания в Telegram.", icon: MessagesSquare },
];

const steps = [
  { step: "א", title: "Диагностика", desc: "На бесплатном пробном занятии определяем ваш уровень и цели." },
  { step: "ב", title: "Программа", desc: "Составляю индивидуальный план занятий под вашу цель." },
  { step: "ג", title: "Уроки", desc: "Онлайн по видеосвязи, 60 минут. Сколько раз в неделю — решаете вы." },
  { step: "ד", title: "Практика", desc: "Между уроками — задания, карточки и упражнения в личном кабинете." },
];

const reasons = [
  { title: "Индивидуальная программа", text: "Обучение строится вокруг целей, уровня и потребностей конкретного ученика — а не по одному учебнику для всех." },
  { title: "Собственная образовательная платформа", text: "Уроки, материалы, упражнения, словарь и прогресс — в личном кабинете, а не в разрозненных файлах и чатах." },
  { title: "Практический иврит", text: "Работаем с реальными ситуациями: бытовыми, учебными и рабочими." },
  { title: "Структурированное обучение", text: "Материал идёт последовательно, с повторением и закреплением пройденного." },
  { title: "Гибкое расписание", text: "Частоту и время занятий согласуем так, как удобно вам. Занятия онлайн — из любой точки мира." },
  { title: "Поддержка между уроками", text: "Задания, карточки и практика в кабинете, а вопросы можно задать в сообщениях." },
];

const prices = [
  {
    plan: "single" as PayPlanKey,
    title: "Разовое занятие",
    subtitle: "Чтобы попробовать или заниматься без обязательств.",
    price: "70", perLesson: "за занятие 60 минут", badge: null as string | null, highlight: false,
    features: ["Урок 60 минут онлайн", "Материалы и домашнее задание в личном кабинете", "Карточки и упражнения для практики"],
  },
  {
    plan: "pack10" as PayPlanKey,
    title: "Пакет из 10 занятий",
    subtitle: "Для регулярных занятий по индивидуальной программе.",
    price: "630", perLesson: "63 ₪ за занятие · одно занятие в подарок", badge: "Для регулярных занятий", highlight: true,
    features: ["Экономия 70 ₪ по сравнению с разовыми", "Индивидуальная программа под ваши цели", "Расписание — как вам удобно", "Действует 3 месяца"],
  },
  {
    plan: "pack20" as PayPlanKey,
    title: "Пакет из 20 занятий",
    subtitle: "Для последовательного обучения по индивидуальной программе с регулярной практикой и закреплением материала.",
    price: "1190", perLesson: "59,5 ₪ за занятие · три занятия в подарок", badge: null, highlight: false,
    features: ["Экономия 210 ₪ по сравнению с разовыми", "Упражнения, карточки и тексты по каждому уроку", "Действует 6 месяцев"],
  },
];

// The same plans for the island's reception (/prices): card payment only where its link is set
const worldPrices: WorldPrice[] = prices.map((p) => ({
  title: p.title, subtitle: p.subtitle, price: p.price, perLesson: p.perLesson, badge: p.badge, highlight: p.highlight,
  features: p.features, pay: payPlan(p.plan) ? `/pay/${p.plan}` : null,
}));

// Real reviews only. Add {name, text} here when there are texts from students — the section appears by itself.
// The teacher, in her own words (the page and her study on the island say the same)
const teacherAbout = [
  "Я помогаю русскоязычным ученикам освоить иврит, разобраться в логике языка и почувствовать себя увереннее в Израиле.",
  "Для каждого ученика я составляю индивидуальную программу с учётом его уровня, целей и темпа обучения. На занятиях мы не просто запоминаем слова и грамматические правила, а учимся применять язык в реальных жизненных ситуациях.",
  "Мне важно, чтобы обучение было понятным, комфортным и позволяло ученику видеть собственный прогресс. Для взрослых и детей используются разные подходы и учебные материалы.",
];
const teacherFacts: Array<[string, string]> = [
  ["Живу в Израиле", "Современный, актуальный иврит"],
  ["Взрослые и дети от 6 лет", "Разные подходы и материалы"],
  ["Программа под ученика", "Уровень, цели и темп"],
  ["Без страха ошибок", "Спокойная атмосфера и видимый прогресс"],
];

const testimonials: Array<{ name: string; text: string }> = [];

const faq: Array<{ q: string; a: string }> = [
  { q: "Я совсем не знаю иврит. С чего начать?", a: "С бесплатного первого занятия. Мы познакомимся, я определю ваш уровень и составлю план. Начать можно с полного нуля — с алфавита и первых слов." },
  { q: "Как проходит бесплатное пробное занятие?", a: "Это 45 минут знакомства онлайн: вместе проходим диагностику уровня, обсуждаем ваши цели и составляем план занятий. Ни к чему не обязывает." },
  { q: "Как проходят уроки?", a: "Индивидуально, онлайн по видеосвязи, 60 минут. Ссылку на урок я присылаю перед занятием. Сколько раз в неделю заниматься — решаете вы." },
  { q: "Чем отличаются занятия для взрослых и детей?", a: "Со взрослыми мы идём по программе под цель: быт, работа, учёба, разговор или экзамен. С детьми от 6 лет уроки проходят в игровой форме — с картинками и интерактивными заданиями; у ребёнка свой, детский кабинет, а для 9–12 лет — миссии-приключения." },
  { q: "Как выглядит индивидуальная программа?", a: "Как маршрут из уроков в личном кабинете: видно, какие уроки пройдены и что дальше, новый урок открывается в день занятия. План составляется после пробного занятия и меняется по ходу обучения." },
  { q: "Что есть в личном кабинете?", a: "Материалы уроков, домашние задания, карточки для повторения слов и упражнения. Домашнее задание можно сдать текстом, фото тетради или голосовым сообщением. Там же — переписка со мной и запись на урок, а если подключить Telegram, придут напоминания об уроках." },
  { q: "Можно ли заниматься на платформе между уроками?", a: "Да. Открытые уроки и материалы остаются в кабинете; между занятиями можно повторять слова на карточках, читать тексты, решать упражнения и мини-тесты и сдавать домашние задания." },
  { q: "Нужно ли покупать учебники?", a: "Нет. Материалы уроков, задания, карточки и тексты — в вашем личном кабинете." },
  { q: "Помогаете подготовиться к экзамену YAEL / YAELNET?", a: "Да. Мы разбираем все форматы заданий и решаем тренировочные тесты в формате экзамена — с текстами, вопросами и сочинением." },
  { q: "Сколько стоят занятия?", a: "Разовое занятие — 70 ₪. Пакет из 10 занятий — 630 ₪ (действует 3 месяца), пакет из 20 занятий — 1190 ₪ (действует 6 месяцев). Первое занятие — бесплатно." },
  { q: "Как оплатить занятия?", a: CARD_PAYMENT_ON
    ? "Банковской картой, через Bit, Apple Pay, Google Pay или PayPal: нажмите «Оплатить картой» у нужного тарифа в разделе «Стоимость». Оплата проходит на защищённой странице сервиса Morning, квитанция придёт вам на почту."
    : "Сейчас — через Bit. Скоро можно будет оплатить и банковской картой или через PayPal." },
  { q: "Можно ли отменить или перенести урок?", a: "Да, если не позже чем за 24 часа до начала: урок, на который вы записались на сайте, можно отменить прямо в личном кабинете. При более поздней отмене или если вы не пришли, урок сгорает — он считается проведённым." },
];

function Eyebrow({ children, center, ink }: { children: React.ReactNode; center?: boolean; ink?: boolean }) {
  return (
    <p className={`flex items-center gap-3 text-label font-semibold uppercase tracking-[0.3em] ${ink ? "text-paper-gold" : "text-lx-sand"} ${center ? "justify-center" : ""}`}>
      <span className={`h-px w-10 ${ink ? "bg-[linear-gradient(90deg,transparent,rgba(138,106,51,0.8))]" : "bg-[linear-gradient(90deg,transparent,rgba(229,195,138,0.85))]"}`} aria-hidden="true" />
      {children}
    </p>
  );
}

const h2 = "font-display text-h2 leading-[1.08] text-lx-text sm:text-h1";
const lead = "text-body leading-relaxed text-lx-muted sm:text-lead";
const sectionY = "py-16 sm:py-24";

const worldContent: WorldContent = {
  platform: platformFeatures.map(({ title, text }) => ({ title, text })),
  steps,
  faq,
  teacher: { about: teacherAbout, facts: teacherFacts },
};

export default async function HomePage({ searchParams }: { searchParams: Promise<{ submitted?: string; error?: string }> }) {
  const { submitted, error } = await searchParams;

  return (
    <div className="lx-home relative min-h-dvh overflow-x-clip text-lx-text" id="top">
      <SceneBackdrop variant="home" />

      <main>
      {/* The first screen: «Glass Jerusalem» — the island, the glass pane with the navigation, the front ledge and the fox */}
      <JaffaWorld courses={worldCourses} prices={worldPrices} content={worldContent} inquiry={submitted ? "sent" : error ?? null} />

      {/* From here on: the sea of the first screen goes on, with pieces of its shore at the edges */}
      <div className="lx-sea lx-sea-ink relative z-10 overflow-hidden">
        <SeaDepth />
        <div className="lx-sea-water" data-sea-drift="0.05" aria-hidden="true" />
        <span className="lx-sea-glint" aria-hidden="true" style={{ top: "9%", left: "8%", ["--gw" as string]: "320px", ["--gt" as string]: "12s" }} />
        <span className="lx-sea-glint" aria-hidden="true" style={{ top: "21%", right: "14%", ["--gw" as string]: "220px", ["--gh" as string]: "8px", ["--gt" as string]: "9s" }} />
        <span className="lx-sea-glint" aria-hidden="true" style={{ top: "43%", left: "38%", ["--gw" as string]: "280px", ["--gt" as string]: "14s" }} />
        <span className="lx-sea-glint" aria-hidden="true" style={{ top: "62%", right: "6%", ["--gw" as string]: "240px", ["--gh" as string]: "9px", ["--gt" as string]: "10s" }} />
        <span className="lx-sea-glint" aria-hidden="true" style={{ top: "84%", left: "22%", ["--gw" as string]: "300px", ["--gt" as string]: "13s" }} />

        {/* Individual programme: a route across a soft landscape */}
        <section id="program" className="relative isolate scroll-mt-4">
          <div className="lx-deco right-0 top-[38%] hidden w-[clamp(150px,13vw,220px)] lg:block" data-sea-depth="-0.07" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element -- a decoration with its own fixed size */}
            <img src="/world/sea/bridge.webp" alt="" width={292} height={580} loading="lazy" decoding="async" draggable={false} />
          </div>
          <div className={`mx-auto grid max-w-[1240px] gap-8 px-5 sm:gap-10 sm:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16 ${sectionY}`}>
            <Reveal className="lx-shade">
              <Eyebrow>Индивидуальная программа</Eyebrow>
              <h2 className={`mt-3 ${h2}`}>Программа строится вокруг вашей цели</h2>
              <p className={`mt-4 sm:mt-5 ${lead}`}>
                На пробном занятии мы определяем уровень и обсуждаем, зачем вам иврит. Из этого складывается план: темы, лексика, ситуации и задания.
              </p>
              <p className={`mt-4 ${lead}`}>
                По ходу обучения план корректируется — по результатам уроков, по тому, что даётся легко, а что требует повторения.
              </p>
            </Reveal>
            <Reveal delay={80}>
              <GoalPrograms />
            </Reveal>
          </div>
        </section>

        {/* Why LexIvrit */}
        <section id="why" className="relative isolate scroll-mt-4">
          <div className="lx-deco bottom-[2%] left-0 hidden w-[clamp(220px,22vw,340px)] lg:block" data-sea-depth="0.06" aria-hidden="true">
            <span className="lx-lamp-glow left-[6%] top-[4%] h-[62%] w-[46%]" />
            {/* eslint-disable-next-line @next/next/no-img-element -- a decoration with its own fixed size */}
            <img className="relative" src="/world/sea/lantern.webp" alt="" width={500} height={480} loading="lazy" decoding="async" draggable={false} />
          </div>
          <div className="mx-auto grid max-w-[1240px] gap-8 px-5 pb-16 pt-6 sm:px-8 sm:pb-24 sm:pt-10 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-16 lg:pb-32">
            <Reveal className="lx-shade relative">
              <Eyebrow>Почему LexIvrit</Eyebrow>
              <h2 className={`mt-3 ${h2}`}>Больше, чем уроки с репетитором</h2>
              <p className={`mt-4 sm:mt-5 ${lead}`}>Занятия с преподавателем и собственная платформа работают вместе: на уроке — объяснение и практика, между уроками — повторение и задания.</p>
            </Reveal>
            <ol className="grid gap-3 sm:grid-cols-2 sm:gap-4">
              {reasons.map((r, i) => (
                <li
                  key={r.title}
                  className="lx-glass-sm lx-lift rounded-card p-5 sm:p-6"
                >
                  <p className="font-display text-h3 italic leading-none text-lx-sand">{String(i + 1).padStart(2, "0")}</p>
                  <h3 className="mt-2 font-display text-title leading-tight text-lx-text">{r.title}</h3>
                  <p className="mt-2 text-body leading-relaxed text-lx-muted">{r.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Reviews: shown only when there are real ones */}
        {testimonials.length > 0 && (
          <section id="reviews" className={`mx-auto max-w-[1240px] scroll-mt-4 px-5 sm:px-8 ${sectionY}`}>
            <Eyebrow>Отзывы</Eyebrow>
            <h2 className={`mt-3 ${h2}`}>Что говорят ученики</h2>
            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {testimonials.map((t) => (
                <figure key={t.name} className="lx-glass-sm rounded-card p-6">
                  <blockquote className="text-body leading-relaxed text-lx-text">«{t.text}»</blockquote>
                  <figcaption className="mt-3 text-small text-lx-sand">{t.name}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {/* Contact form: the warmest, most lit place of the page */}
        <section id="contact" className="relative isolate scroll-mt-4">
          <div className={`relative mx-auto grid max-w-[1240px] gap-10 px-5 sm:gap-12 sm:px-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16 ${sectionY}`}>
            <Reveal className="lx-shade">
              <Eyebrow>Пробное занятие</Eyebrow>
              <h2 className={`mt-3 ${h2}`}>Начните с бесплатного пробного занятия</h2>
              <p className={`mt-4 sm:mt-5 ${lead}`}>
                Оставьте контактные данные, и мы договоримся об удобном времени, познакомимся, определим ваш уровень и обсудим цели обучения.
              </p>
              <ul className="mt-6 space-y-3 sm:mt-8">
                {["45 минут онлайн", "Знакомство и определение уровня", "Обсуждаем цели и составляем план", "Ни к чему не обязывает"].map((t) => (
                  <li key={t} className="flex items-center gap-3 text-body text-lx-text">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-lx-sand" strokeWidth={1.5} /> {t}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={80} className="lx-glass lx-glass-deep rounded-panel p-5 sm:p-9">
              {(submitted || error) && (
                <p role="status" className={`mb-6 flex items-start gap-3 rounded-card border px-4 py-3 text-body ${submitted ? "border-success/45 bg-success/8" : "border-danger/50 bg-danger/8"}`}>
                  {submitted ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-lx-success" /> : <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-lx-coral" />}
                  {submitted
                    ? "Спасибо! Заявка отправлена — я свяжусь с вами в течение дня."
                    : error === "validation" ? "Укажите имя и способ связи, чтобы отправить заявку."
                    : error === "rate" ? "С этого устройства уже отправлено несколько заявок. Если нужно что-то добавить — напишите, пожалуйста, в мессенджер." : "Не получилось отправить заявку. Попробуйте ещё раз или напишите в мессенджер."}
                </p>
              )}
              <InquiryForm />
            </Reveal>
          </div>
        </section>

      </div>
      </main>

      {/* Footer: outside <main>, over its own solid background */}
      <footer className="lx-shore lx-sea-ink relative isolate z-10 overflow-hidden pb-24 pt-10 sm:pb-28 sm:pt-12">
          <div className="lx-shore-line mx-auto mb-10 max-w-[900px] sm:mb-12" aria-hidden="true" />
          {/* eslint-disable-next-line @next/next/no-img-element -- the shore in the corners: decoration */}
          <img className="lx-deco bottom-0 left-0 w-[clamp(150px,19vw,300px)]" src="/world/sea/bl.webp" alt="" width={480} height={348} loading="lazy" decoding="async" draggable={false} aria-hidden="true" />
          {/* eslint-disable-next-line @next/next/no-img-element -- the shore in the corners: decoration */}
          <img className="lx-deco bottom-0 right-0 w-[clamp(120px,14vw,230px)]" src="/world/sea/br.webp" alt="" width={304} height={172} loading="lazy" decoding="async" draggable={false} aria-hidden="true" />
          <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-between gap-6 px-5 sm:px-8 md:flex-row md:items-start">
            <div className="flex flex-col items-center gap-1 md:items-start">
              <Logo />
              <span lang="he" dir="rtl" className="text-small text-lx-muted">סטודיו לעברית</span>
            </div>
            <nav aria-label="Ссылки в подвале" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-small text-lx-muted">
              <Link href="/courses" className="hover:text-lx-text">Курсы</Link>
              <Link href="/platform" className="hover:text-lx-text">Платформа</Link>
              <Link href="/prices" className="hover:text-lx-text">Стоимость</Link>
              <Link href="/faq" className="hover:text-lx-text">Вопросы</Link>
              <Link href="/trial" className="hover:text-lx-text">Записаться</Link>
              <Link href="/login" className="hover:text-lx-text">Личный кабинет</Link>
              <Link href="/terms" className="hover:text-lx-text">Условия покупки</Link>
              <Link href="/privacy" className="hover:text-lx-text">Конфиденциальность</Link>
            </nav>
          </div>
          <p className="mt-8 text-center text-small text-lx-muted/80 sm:mt-10">© {new Date().getFullYear()} LexIvrit · Студия иврита. Израиль.</p>
        </footer>
    </div>
  );
}
