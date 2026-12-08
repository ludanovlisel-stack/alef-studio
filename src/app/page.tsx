import Link from "next/link";
import { CARD_PAYMENT_ON, payPlan, type PayPlanKey } from "@/lib/payments";
import {
  ArrowRight, BookOpenText, CheckCircle2, CreditCard, ClipboardCheck, Layers, UserRound, MessageCircle, MessagesSquare, NotebookPen, PlayCircle, Route, Sparkles, TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { SceneBackdrop } from "@/components/brand/SceneBackdrop";
import { Logo } from "@/components/brand/Logo";
import { Reveal } from "@/components/brand/Reveal";
import { Lantern, RouteVignette, type VignetteKind } from "@/components/brand/Illustrations";
import { HeroFox } from "@/components/home/HeroFox";
import { HomeMobileMenu } from "@/components/home/HomeMobileMenu";
import { PlatformShowcase, type PlatformView } from "@/components/home/PlatformShowcase";
import { TryTask } from "@/components/home/TryTask";
import { GoalPrograms } from "@/components/home/GoalPrograms";
import { FaqList } from "@/components/home/FaqList";
import { InquiryForm } from "@/components/home/InquiryForm";
import { Fireflies, GlowSpot, LetterMark, OliveSprig, RouteMap, SectionDivider } from "@/components/home/Ornaments";
import { TeacherPortrait, type PortraitVariant } from "@/components/home/TeacherPortrait";

/** How the teacher's photo is framed: a large round portrait, or "medallion" for a tall oval */
const TEACHER_PORTRAIT: PortraitVariant = "circle";

// Everything said on this page must be true of the studio today: no invented reviews, numbers or features.
// The look is «warm academia»: deep emerald, candle-gold light, olive sprigs and Hebrew letters as ornament.

const nav = [
  { href: "#courses", label: "Курсы" },
  { href: "#platform", label: "Платформа" },
  { href: "#how", label: "Как проходят занятия" },
  { href: "#teacher", label: "Преподаватель" },
  { href: "#prices", label: "Стоимость" },
  { href: "#faq", label: "Вопросы" },
];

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

const platformViews: PlatformView[] = [
  {
    key: "lesson", tab: "Интерактивный урок", title: "Урок «Алфавит: буквы א–ה»",
    text: "Материал по разделам, слова урока, заметки и упражнения с автопроверкой — всё на одном экране.",
    image: "/home/platform-lesson.webp", alt: "Страница урока в личном кабинете: план урока, материал, слова урока и прогресс",
  },
  {
    key: "lessons", tab: "Мои уроки", title: "Список уроков ученика",
    text: "Уроки идут по порядку: новый открывается в день занятия, пройденные остаются доступны.",
    image: "/home/platform-lessons.webp", alt: "Список уроков в личном кабинете",
  },
  {
    key: "program", tab: "Программа и прогресс", title: "Маршрут обучения",
    text: "Индивидуальная программа в виде маршрута: видно, что пройдено и что впереди.",
    image: "/home/platform-program.webp", alt: "Маршрут обучения с уроками и полосой прогресса",
  },
  {
    key: "flashcards", tab: "Личный словарь", title: "Карточки со словами",
    text: "Все слова из ваших уроков на карточках: иврит с огласовками, перевод и повторение.",
    image: "/home/platform-flashcards.webp", alt: "Личный словарь: карточка со словом на иврите",
  },
  {
    key: "practice", tab: "Практика", title: "Практика между уроками",
    text: "Карточки, чтение, разговорные фразы, грамматика и мини-тесты — из слов и тем ваших уроков.",
    image: "/home/platform-practice.webp", alt: "Раздел практики: карточки слов, чтение, разговор, грамматика, мини-тесты",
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

// Real reviews only. Add {name, text} here when there are texts from students — the section appears by itself.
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
    <p className={`flex items-center gap-3 text-label font-semibold uppercase tracking-[0.3em] ${ink ? "text-[#8a6a33]" : "text-[#E5C38A]"} ${center ? "justify-center" : ""}`}>
      <span className={`h-px w-10 ${ink ? "bg-[linear-gradient(90deg,transparent,rgba(138,106,51,0.8))]" : "bg-[linear-gradient(90deg,transparent,rgba(229,195,138,0.85))]"}`} aria-hidden="true" />
      {children}
    </p>
  );
}

const h2 = "font-display text-[34px] leading-[1.08] text-lx-text sm:text-h1";
const lead = "text-[16.5px] leading-relaxed text-lx-muted sm:text-[17px]";
const sectionY = "py-16 sm:py-24";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ submitted?: string; error?: string }> }) {
  const { submitted, error } = await searchParams;

  return (
    <div className="lx-home relative min-h-dvh overflow-x-clip text-lx-text" id="top">
      <SceneBackdrop variant="home" />

      {/* Navigation */}
      <header className="relative z-40">
        <div className="relative mx-auto flex max-w-[1320px] items-center gap-2 px-4 py-4 min-[360px]:gap-3 sm:gap-4 sm:px-8 lg:py-6">
          {/* On the narrowest phones the logo is a little smaller, so the cabinet button still fits. The section links show from 1280 px; below that they are in the menu button */}
          <Logo className="max-[359px]:gap-1.5 max-[359px]:[&>span>span:first-child]:text-[24px] max-[359px]:[&>span>span:last-child]:whitespace-nowrap max-[359px]:[&>span>span:last-child]:tracking-[0.16em] max-[359px]:[&>svg]:h-8 max-[359px]:[&>svg]:w-8" />
          <nav aria-label="Разделы сайта" className="mx-auto hidden items-center gap-6 xl:flex 2xl:gap-7">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="whitespace-nowrap text-[14.5px] text-[#ece4d2] underline-offset-[6px] transition-colors hover:text-[#fff6e4] hover:underline hover:decoration-[#E5C38A]">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-2 xl:ms-0">
            {/* The way into the cabinet, spelled out: a framed button with a person icon (the label shortens on narrow screens) */}
            <Link href="/login" aria-label="Войти в личный кабинет" className="lx-btn-ghost inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[14.5px] font-medium min-[360px]:px-3 sm:px-4">
              <UserRound className="h-[18px] w-[18px] shrink-0 text-[#E5C38A]" strokeWidth={1.7} aria-hidden="true" />
              <span className="min-[360px]:hidden">Войти</span>
              <span className="hidden min-[360px]:inline sm:hidden">Кабинет</span>
              <span className="hidden sm:inline">Личный кабинет</span>
            </Link>
            <Link href="#contact" data-paw className="lx-btn-sand hidden h-11 items-center gap-2 whitespace-nowrap rounded-full px-5 text-[14.5px] font-semibold sm:inline-flex">
              Пробное занятие
            </Link>
            <HomeMobileMenu items={nav} />
          </div>
        </div>
      </header>

      <main>
      {/* Hero: the evening landscape, the glowing arch with א, and the fox keeping its books */}
      <section className="relative z-10 mx-auto grid max-w-[1320px] gap-4 px-5 pb-8 pt-4 sm:gap-8 sm:px-8 sm:pb-14 sm:pt-6 lg:min-h-[calc(100svh-104px)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-end lg:pb-16">
        <div className="lx-reveal relative max-w-[640px]">
          {/* A soft local shade behind the text, so it stays readable over the painting */}
          <div aria-hidden="true" className="pointer-events-none absolute -inset-x-20 -inset-y-16 -z-10 bg-[radial-gradient(closest-side,rgba(10,36,32,0.58),rgba(10,36,32,0.22)_60%,transparent)]" />
          <p className="text-label font-semibold uppercase tracking-[0.34em] text-[#F5E9D5]/90">Студия иврита · онлайн</p>
          <div className="relative mt-3 w-fit" aria-hidden="true">
            <p className="font-display text-[58px] font-semibold italic leading-[0.95] text-transparent [font-size-adjust:none] bg-[linear-gradient(180deg,#fff4dc_8%,#f0d29c_55%,#d6a964)] bg-clip-text drop-shadow-[0_0_24px_rgba(229,195,138,0.35)] sm:text-[84px] lg:text-[96px]">
              LexIvrit
            </p>
            <svg viewBox="0 0 520 150" className="pointer-events-none absolute -inset-x-6 -top-3 h-[125%] w-[calc(100%+3rem)]">
              <ellipse cx="260" cy="80" rx="250" ry="50" fill="none" stroke="url(#hero-orbit)" strokeWidth="1.3" transform="rotate(-6 260 80)" />
              <circle cx="470" cy="52" r="3" fill="#fff0cf" />
              <defs>
                <linearGradient id="hero-orbit" x1="0" x2="1">
                  <stop offset="0" stopColor="#f0d29c" stopOpacity="0" />
                  <stop offset="0.6" stopColor="#f0d29c" stopOpacity="0.45" />
                  <stop offset="1" stopColor="#f0d29c" stopOpacity="0.15" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <h1 className="mt-4 max-w-[19ch] font-display text-[34px] leading-[1.06] text-[#F5E9D5] sm:mt-5 sm:text-[50px]">
            Иврит для жизни, учёбы и работы в&nbsp;Израиле
          </h1>
          <p className="mt-4 max-w-[50ch] text-body leading-relaxed text-[#e8e2d0] sm:mt-5 sm:text-[17.5px]">
            Индивидуальные онлайн-занятия для взрослых и детей от 6 лет. Персональная программа, интерактивные уроки и собственная
            образовательная платформа — от первых букв до уверенного общения.
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center">
            <Link href="#contact" data-paw className="lx-btn-sand inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-full px-6 text-center text-body font-semibold sm:min-h-[54px] sm:px-7">
              {/* On phones a shorter label, so the main button stays on one line */}
              <span className="sm:hidden">Бесплатное пробное занятие</span>
              <span className="hidden sm:inline">Записаться на бесплатное пробное занятие</span>
              <ArrowRight className="h-5 w-5 shrink-0 rtl:-scale-x-100" />
            </Link>
            <Link href="#how" className="lx-btn-ghost inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-full px-6 text-[15px] sm:min-h-[54px]">
              <PlayCircle className="h-5 w-5 text-[#E5C38A]" strokeWidth={1.5} /> Посмотреть, как проходят уроки
            </Link>
          </div>
          <p className="mt-4 text-small text-[#d9d6c6]">
            Пробное занятие: 45 минут · знакомство · определение уровня · план обучения
          </p>

          <dl className="mt-8 hidden max-w-[560px] grid-cols-3 border-t border-[rgba(245,233,213,0.2)] pt-5 text-[13.5px] sm:mt-10 sm:grid">
            {[
              ["Формат", "онлайн, по видеосвязи"],
              ["Урок", "60 минут"],
              ["Ученики", "взрослые и дети от 6 лет"],
            ].map(([k, v], i) => (
              <div key={k} className={i ? "border-s border-[rgba(245,233,213,0.14)] ps-4" : "pe-4"}>
                <dt className="text-[11.5px] uppercase tracking-[0.2em] text-[#E5C38A]">{k}</dt>
                <dd className="mt-1 leading-snug text-[#eee7d6]">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* The fox on its books at the foot of the arch: the keeper of the books and the guide into Hebrew */}
        <div className="relative flex justify-center sm:justify-end lg:h-full lg:min-h-[360px]">
          <div className="relative w-[min(330px,86vw)] lg:absolute lg:bottom-0 lg:end-[1%] lg:w-[min(640px,100%)]">
            <div className="absolute -bottom-5 left-[6%] right-[2%] h-20 rounded-[50%] bg-[radial-gradient(closest-side,rgba(10,30,24,0.8),transparent)]" aria-hidden="true" />
            <HeroFox />
          </div>
        </div>

        {/* On phones the three facts come under the fox, in one light line */}
        <p className="text-center text-[13.5px] text-[#e3ddcb] sm:hidden">
          Онлайн, по видеосвязи · урок 60 минут · взрослые и дети от 6 лет
        </p>
      </section>

      {/* From here on the painting recedes into a warm, candle-lit reading space */}
      <div className="relative z-10 bg-[linear-gradient(180deg,rgba(12,44,40,0)_0,rgba(12,44,40,0.86)_150px,rgba(11,41,38,0.93)_100%)]">

        {/* Directions */}
        <section id="courses" className="relative mx-auto max-w-[1240px] scroll-mt-4 px-5 pb-16 pt-12 sm:px-8 sm:pb-24 sm:pt-20">
          <GlowSpot className="-end-40 -top-10 h-[420px] w-[620px]" />
          <Reveal className="relative grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <Eyebrow>Направления обучения</Eyebrow>
              <h2 className={`mt-3 ${h2}`}>Выберите свой маршрут</h2>
            </div>
            <p className={`max-w-[44ch] ${lead}`}>Не уверены, что подходит? Уровень и направление определим на бесплатном пробном занятии.</p>
          </Reveal>

          <div className="relative mt-8 grid gap-4 sm:mt-10 sm:gap-5 md:grid-cols-3">
            {adultCourses.map((c, i) => (
              <Reveal key={c.title} delay={i * 60} className="h-full">
                <article className="group relative flex h-full flex-col overflow-hidden rounded-[22px] border border-[rgba(229,195,138,0.22)] bg-[linear-gradient(180deg,rgba(27,72,64,0.78),rgba(18,54,48,0.82))] shadow-[0_18px_50px_rgba(5,20,16,0.35)] transition-[border-color,transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-[rgba(229,195,138,0.55)] hover:shadow-[0_22px_60px_rgba(5,20,16,0.4),0_0_40px_rgba(229,195,138,0.12)] motion-reduce:hover:translate-y-0">
                  <LetterMark letter={c.letter} className="absolute -bottom-8 end-3 text-[150px] text-[#E5C38A] opacity-[0.07]" />
                  <div className="relative h-[100px] overflow-hidden sm:h-[150px]">
                    <RouteVignette kind={c.kind} className="opacity-90 transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:group-hover:scale-100" />
                    {/* A warm wash over the little picture, so it sits in the same evening light */}
                    <div className="absolute inset-0 mix-blend-soft-light bg-[linear-gradient(180deg,rgba(255,190,120,0.35),transparent)]" />
                    <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(12,44,40,0.05)_30%,rgba(27,72,64,0.97))]" />
                    <span className="absolute start-4 top-4 rounded-full border border-[rgba(245,233,213,0.35)] bg-[rgba(12,40,36,0.72)] px-3 py-1 text-label font-medium text-[#F5E9D5]">{c.level}</span>
                  </div>
                  <div className="relative flex flex-1 flex-col px-5 pb-5 pt-1 sm:px-6 sm:pb-6 sm:pt-2">
                    <h3 className="font-display text-[26px] leading-tight text-lx-text sm:text-h3">{c.title}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-lx-muted">{c.description}</p>
                    <ul className="mt-4 space-y-2 border-t border-[rgba(229,195,138,0.16)] pt-4">
                      {c.features.map((f) => (
                        <li key={f} className="flex items-start gap-2.5 text-[14.5px] text-[#efe8d8]">
                          <span className="mt-[8px] h-1.5 w-1.5 shrink-0 rotate-45 bg-[#E5C38A]" aria-hidden="true" /> {f}
                        </li>
                      ))}
                    </ul>
                    <Link href="#contact" className="mt-auto flex items-center justify-between gap-2 pt-5 text-[15px] font-medium text-lx-text sm:pt-6" aria-label={`Записаться на пробное занятие: ${c.title}`}>
                      Записаться на пробное
                      <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[rgba(229,195,138,0.6)] text-[#E5C38A] transition-colors group-hover:bg-[rgba(229,195,138,0.16)]">
                        <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
                      </span>
                    </Link>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>

          {/* Children: a separate, warmer direction, so grown-ups do not take the game format for the whole studio */}
          <Reveal className="relative mt-4 sm:mt-5">
            <article className="group relative grid overflow-hidden rounded-[22px] border border-[rgba(240,190,150,0.38)] bg-[linear-gradient(110deg,rgba(120,84,52,0.42),rgba(27,72,64,0.75)_55%,rgba(27,72,64,0.6))] shadow-[0_18px_50px_rgba(5,20,16,0.35)] md:grid-cols-[280px_minmax(0,1fr)_auto] md:items-center">
              <div className="relative h-[120px] overflow-hidden md:h-full md:min-h-[190px]">
                <RouteVignette kind="cube" className="transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:group-hover:scale-100" />
                <div className="absolute inset-0 mix-blend-soft-light bg-[linear-gradient(180deg,rgba(255,180,120,0.45),transparent)]" />
                <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,rgba(60,62,48,0.9))] md:bg-[linear-gradient(90deg,transparent_50%,rgba(70,66,50,0.85))]" />
              </div>
              <div className="px-5 py-4 sm:px-6 sm:py-5 md:px-8">
                <p className="text-label font-semibold uppercase tracking-[0.24em] text-[#f3cfa8]">Детское направление · от 6 лет</p>
                <h3 className="mt-1.5 font-display text-h3 leading-tight text-lx-text sm:text-[30px]">Иврит для детей</h3>
                <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-[#e6dfcd]">
                  Буквы, чтение по слогам и первые фразы — в игровой форме, с картинками и интерактивными заданиями.
                  У ребёнка свой детский кабинет, а для 9–12 лет — миссии-приключения.
                </p>
              </div>
              <div className="px-5 pb-5 sm:px-6 sm:pb-6 md:pb-0 md:pe-8 md:ps-0">
                <Link href="#contact" className="lx-btn-ghost inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-full px-5 text-[15px]">
                  Записать ребёнка <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
                </Link>
              </div>
            </article>
          </Reveal>
        </section>

        <SectionDivider letter="ל" className="-mb-2 sm:-mb-4" />

        {/* The platform: a lit «desk» with the real cabinet on it */}
        <section id="platform" className={`relative scroll-mt-4 overflow-hidden ${sectionY}`}>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_45%_at_68%_42%,rgba(229,195,138,0.16),transparent_70%),radial-gradient(40%_40%_at_0%_100%,rgba(120,146,123,0.14),transparent_70%)]" />
          <LetterMark letter="ל" className="absolute -start-6 top-4 text-[260px] text-[#E5C38A] opacity-[0.04] sm:text-[380px]" />
          <div className="relative mx-auto max-w-[1240px] px-5 sm:px-8">
            <Reveal className="max-w-[760px]">
              <Eyebrow>Образовательная платформа</Eyebrow>
              <h2 className={`mt-3 ${h2}`}>Ваше личное пространство для изучения иврита</h2>
              <p className={`mt-4 max-w-[60ch] ${lead}`}>
                Все уроки, материалы, задания и прогресс — в одном месте. Продолжайте обучение между занятиями в удобном для вас темпе.
              </p>
            </Reveal>

            <Reveal className="mt-8 sm:mt-12">
              <PlatformShowcase views={platformViews} />
            </Reveal>

            <ul className="mt-10 grid grid-cols-2 gap-3 sm:mt-16 sm:gap-4 lg:grid-cols-4">
              {platformFeatures.map((f) => (
                <li key={f.title} className="rounded-[18px] border border-[rgba(229,195,138,0.14)] bg-[linear-gradient(160deg,rgba(27,72,64,0.55),rgba(14,46,42,0.4))] p-4 sm:p-5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[rgba(229,195,138,0.13)] text-[#E5C38A] shadow-[0_0_18px_rgba(229,195,138,0.15)]" aria-hidden="true">
                    <f.icon className="h-[18px] w-[18px]" strokeWidth={1.6} />
                  </span>
                  <p className="mt-3 text-[14.5px] font-semibold leading-snug text-lx-text sm:text-body">{f.title}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-lx-muted sm:text-[14.5px]">{f.text}</p>
                </li>
              ))}
            </ul>

            <div className="mt-8 sm:mt-10">
              <TryTask />
            </div>
          </div>
        </section>

        {/* Individual programme: a route across a soft landscape */}
        <section id="program" className="relative scroll-mt-4 bg-[radial-gradient(70%_60%_at_0%_30%,rgba(229,195,138,0.11),transparent_65%),linear-gradient(180deg,rgba(27,72,64,0)_0%,rgba(27,72,64,0.5)_18%,rgba(27,72,64,0.4)_80%,rgba(27,72,64,0)_100%)]">
          <div className={`mx-auto grid max-w-[1240px] gap-8 px-5 sm:gap-10 sm:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16 ${sectionY}`}>
            <Reveal>
              <Eyebrow>Индивидуальная программа</Eyebrow>
              <h2 className={`mt-3 ${h2}`}>Программа строится вокруг вашей цели</h2>
              <p className={`mt-4 sm:mt-5 ${lead}`}>
                На пробном занятии мы определяем уровень и обсуждаем, зачем вам иврит. Из этого складывается план: темы, лексика, ситуации и задания.
              </p>
              <p className={`mt-4 ${lead}`}>
                По ходу обучения план корректируется — по результатам уроков, по тому, что даётся легко, а что требует повторения.
              </p>
              <RouteMap className="mt-6 w-full max-w-[420px] sm:mt-10" />
            </Reveal>
            <Reveal delay={80}>
              <GoalPrograms />
            </Reveal>
          </div>
        </section>

        {/* Teacher: a warm study, lamplight and olive leaves around the portrait */}
        <section id="teacher" className="relative scroll-mt-4 overflow-hidden bg-[linear-gradient(135deg,#21453a_0%,#183c34_45%,#11312e_100%)]">
          {/* Soft edges, so the warm study fades in and out of the page instead of starting with a line */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-[linear-gradient(180deg,rgba(11,41,38,0.95),transparent)]" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-[linear-gradient(0deg,rgba(11,41,38,0.95),transparent)]" />
          <GlowSpot className="-start-32 top-0 h-[560px] w-[640px] opacity-90" />
          <Fireflies className="hidden lg:block" count={6} />
          <div className={`relative mx-auto grid max-w-[1240px] items-center gap-10 px-5 sm:px-8 lg:grid-cols-[minmax(0,480px)_minmax(0,1fr)] lg:gap-16 ${sectionY}`}>
            <Reveal className="py-4 sm:py-6">
              {/* "circle" or "medallion" (a tall oval); see TeacherPortrait */}
              <TeacherPortrait variant={TEACHER_PORTRAIT} />
            </Reveal>
            <Reveal delay={80}>
              <Eyebrow>Основатель студии</Eyebrow>
              <h2 className={`mt-3 ${h2}`}>Знакомьтесь, Лисэль</h2>
              <p className="mt-3 font-display text-[21px] italic leading-snug text-[#F5E9D5] sm:text-[24px]">Преподаватель иврита, переводчик и создатель студии LexIvrit.</p>
              <div className={`mt-5 space-y-4 sm:mt-6 ${lead} text-[#e6e0cf]`}>
                <p>Я помогаю русскоязычным ученикам освоить иврит, разобраться в логике языка и почувствовать себя увереннее в Израиле.</p>
                <p>Для каждого ученика я составляю индивидуальную программу с учётом его уровня, целей и темпа обучения. На занятиях мы не просто запоминаем слова и грамматические правила, а учимся применять язык в реальных жизненных ситуациях.</p>
                <p>Мне важно, чтобы обучение было понятным, комфортным и позволяло ученику видеть собственный прогресс. Для взрослых и детей используются разные подходы и учебные материалы.</p>
              </div>
              <ul className="mt-7 grid gap-3 sm:mt-8 sm:grid-cols-2">
                {[
                  ["Живу в Израиле", "Современный, актуальный иврит"],
                  ["Взрослые и дети от 6 лет", "Разные подходы и материалы"],
                  ["Программа под ученика", "Уровень, цели и темп"],
                  ["Без страха ошибок", "Спокойная атмосфера и видимый прогресс"],
                ].map(([t, d]) => (
                  <li key={t} className="rounded-card border border-[rgba(229,195,138,0.18)] bg-[rgba(245,233,213,0.05)] px-4 py-3">
                    <p className="text-[15.5px] font-semibold text-lx-text">{t}</p>
                    <p className="text-[14.5px] text-lx-muted">{d}</p>
                  </li>
                ))}
              </ul>
              <Link href="#contact" data-paw className="lx-btn-sand mt-7 flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-2 text-[15px] font-semibold sm:mt-8 sm:inline-flex">
                <span className="sm:hidden">Бесплатное пробное занятие</span>
                <span className="hidden sm:inline">Познакомиться на бесплатном пробном занятии</span>
                <ArrowRight className="h-4 w-4 shrink-0 rtl:-scale-x-100" />
              </Link>
            </Reveal>
          </div>
        </section>

        {/* How it works: a cream «page of a book» between the dark sections */}
        <section id="how" className="relative scroll-mt-4 px-3 py-12 sm:px-6 sm:py-20">
          <div className="lx-paper relative mx-auto max-w-[1240px] overflow-hidden rounded-[28px] px-5 py-12 shadow-[0_30px_80px_rgba(4,16,12,0.45)] sm:rounded-[36px] sm:px-10 sm:py-16">
            <OliveSprig tone="ink" className="absolute -start-4 -top-2 h-[60px] w-[130px] -rotate-[8deg] opacity-80 sm:h-[86px] sm:w-[190px]" />
            <OliveSprig tone="ink" flip className="absolute -bottom-3 -end-4 h-[60px] w-[130px] -rotate-[8deg] opacity-80 sm:h-[86px] sm:w-[190px]" />
            <Reveal className="text-center">
              <Eyebrow center ink>Шаг за шагом</Eyebrow>
              <h2 className="mt-3 font-display text-[34px] leading-[1.08] text-[#17332f] sm:text-h1">Как проходят занятия</h2>
            </Reveal>
            <ol className="relative mx-auto mt-10 grid max-w-[1100px] gap-8 sm:mt-14 md:grid-cols-4 md:gap-6">
              {/* The thread that joins the steps: across on wide screens, down on phones */}
              <span className="pointer-events-none absolute inset-x-[12.5%] top-[35px] hidden h-px bg-[linear-gradient(90deg,transparent,rgba(138,106,51,0.55)_15%,rgba(138,106,51,0.55)_85%,transparent)] md:block" aria-hidden="true" />
              <span className="pointer-events-none absolute bottom-8 start-[35px] top-8 w-px bg-[linear-gradient(180deg,rgba(138,106,51,0.55),rgba(138,106,51,0.15))] md:hidden" aria-hidden="true" />
              {steps.map((s, i) => (
                <Reveal key={s.title} delay={i * 90} className="relative">
                  <li className="flex list-none items-start gap-5 md:flex-col md:items-center md:text-center">
                    <span lang="he" className="relative flex h-[70px] w-[70px] shrink-0 items-center justify-center rounded-t-[36px] rounded-b-[14px] border border-[#c9a463] bg-[linear-gradient(180deg,#22513f,#163d36)] font-hebrew text-[34px] text-[#F5E9D5] shadow-[0_10px_24px_rgba(23,51,47,0.28),inset_0_1px_0_rgba(255,240,210,0.25)]" aria-hidden="true">
                      {s.step}
                    </span>
                    <div className="pt-2 md:pt-0">
                      <h3 className="font-display text-[26px] text-[#17332f] md:mt-4">
                        <span className="sr-only">Шаг {i + 1}. </span>{s.title}
                      </h3>
                      <p className="mt-1 max-w-[30ch] text-[15px] leading-relaxed text-[#4a5a52] md:mx-auto">{s.desc}</p>
                    </div>
                  </li>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* Why LexIvrit */}
        <section id="why" className="relative mx-auto max-w-[1240px] scroll-mt-4 px-5 pb-16 pt-6 sm:px-8 sm:pb-24 sm:pt-10">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-16">
            <Reveal className="relative">
              <Eyebrow>Почему LexIvrit</Eyebrow>
              <h2 className={`mt-3 ${h2}`}>Больше, чем уроки с репетитором</h2>
              <p className={`mt-4 sm:mt-5 ${lead}`}>Занятия с преподавателем и собственная платформа работают вместе: на уроке — объяснение и практика, между уроками — повторение и задания.</p>
              <Lantern className="mt-8 hidden h-[120px] w-[74px] lg:block" />
            </Reveal>
            <ol className="grid gap-3 sm:grid-cols-2 sm:gap-4">
              {reasons.map((r, i) => (
                <li
                  key={r.title}
                  className={`rounded-[20px] border p-5 sm:p-6 ${i % 3 === 0 ? "border-[rgba(229,195,138,0.3)] bg-[linear-gradient(150deg,rgba(229,195,138,0.13),rgba(27,72,64,0.35))]" : "border-[rgba(245,233,213,0.1)] bg-[rgba(27,72,64,0.32)]"}`}
                >
                  <p className="font-display text-[30px] italic leading-none text-[#E5C38A]">{String(i + 1).padStart(2, "0")}</p>
                  <h3 className="mt-2 font-display text-[23px] leading-tight text-lx-text">{r.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-lx-muted">{r.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <SectionDivider letter="מ" />

        {/* Pricing */}
        <section id="prices" className={`relative scroll-mt-4 overflow-hidden ${sectionY}`}>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_40%_at_50%_55%,rgba(229,195,138,0.13),transparent_70%)]" />
          <div className="relative mx-auto max-w-[1240px] px-5 sm:px-8">
            <Reveal className="text-center">
              <Eyebrow center>Стоимость</Eyebrow>
              <h2 className={`mt-3 ${h2}`}>Стоимость занятий</h2>
              <p className={`mx-auto mt-4 max-w-[58ch] ${lead}`}>Все занятия — онлайн, 60 минут. Занимайтесь в своём темпе: сколько раз в неделю — решаете вы.</p>
            </Reveal>

            <div className="mx-auto mt-7 flex max-w-3xl items-center justify-center gap-3 rounded-full border border-[rgba(229,195,138,0.45)] bg-[rgba(229,195,138,0.08)] px-5 py-3 text-center text-[15px] shadow-[0_0_30px_rgba(229,195,138,0.12)] sm:mt-8">
              <Sparkles className="hidden h-4 w-4 shrink-0 text-[#E5C38A] sm:block" strokeWidth={1.6} aria-hidden="true" />
              <span className="font-semibold text-lx-text">Первое занятие — бесплатно.</span>
              <span className="hidden text-lx-muted sm:inline">45 минут: знакомство, диагностика уровня и план.</span>
            </div>

            <div className="mt-8 grid items-stretch gap-4 sm:mt-10 sm:gap-5 md:grid-cols-3">
              {prices.map((p, i) => (
                <Reveal key={p.title} delay={i * 70} className="h-full">
                  <div className={`relative flex h-full flex-col rounded-panel border p-6 sm:p-7 ${p.highlight ? "border-[rgba(229,195,138,0.7)] bg-[linear-gradient(180deg,rgba(229,195,138,0.16),rgba(27,72,64,0.82)_45%)] shadow-[0_24px_60px_rgba(5,18,14,0.4),0_0_50px_rgba(229,195,138,0.16)]" : "border-[rgba(245,233,213,0.14)] bg-[rgba(27,72,64,0.4)]"}`}>
                    {p.badge && (
                      <span className="absolute -top-3 start-7 rounded-full border border-[rgba(229,195,138,0.7)] bg-[#183c34] px-3 py-1 text-label font-medium text-[#E5C38A]">
                        {p.badge}
                      </span>
                    )}
                    <h3 className="font-display text-[27px] leading-tight text-lx-text sm:text-h3">{p.title}</h3>
                    <p className="mt-1 text-[14.5px] leading-snug text-lx-muted md:min-h-[4.2em]">{p.subtitle}</p>
                    <p className="mt-5 font-display text-[50px] font-semibold leading-none text-[#F5E9D5] [font-size-adjust:none] sm:mt-6 sm:text-[52px]">{p.price} ₪</p>
                    <p className="mt-2 text-[14.5px] text-[#E5C38A]">{p.perLesson}</p>
                    <ul className="mt-5 flex-1 space-y-2.5 border-t border-[rgba(229,195,138,0.16)] pt-5 sm:mt-6">
                      {p.features.map((f) => (
                        <li key={f} className="flex items-start gap-2.5 text-[14.5px] text-[#efe8d8]">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#E5C38A]" strokeWidth={1.5} /> {f}
                        </li>
                      ))}
                    </ul>
                    {payPlan(p.plan) ? (
                      <>
                        <Link href={`/pay/${p.plan}`} className={`mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-semibold sm:mt-7 ${p.highlight ? "lx-btn-sand" : "lx-btn-ghost"}`}>
                          <CreditCard className="h-4 w-4" strokeWidth={1.8} /> Оплатить картой
                        </Link>
                        <Link href="#contact" className="mt-3 text-center text-[13.5px] text-lx-muted underline-offset-2 hover:text-lx-text hover:underline">
                          или сначала бесплатное занятие
                        </Link>
                      </>
                    ) : (
                      <Link href="#contact" className={`mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-semibold sm:mt-7 ${p.highlight ? "lx-btn-sand" : "lx-btn-ghost"}`}>
                        Записаться
                      </Link>
                    )}
                  </div>
                </Reveal>
              ))}
            </div>
            <p className="mx-auto mt-7 max-w-[70ch] text-center text-[13.5px] leading-relaxed text-lx-muted sm:mt-8">
              Пакет из 10 занятий действует 3 месяца, из 20 занятий — 6 месяцев. Темп освоения уровня зависит от начальной подготовки,
              частоты занятий и самостоятельной практики.
            </p>
          </div>
        </section>

        {/* Reviews: shown only when there are real ones */}
        {testimonials.length > 0 && (
          <section id="reviews" className={`mx-auto max-w-[1240px] scroll-mt-4 px-5 sm:px-8 ${sectionY}`}>
            <Eyebrow>Отзывы</Eyebrow>
            <h2 className={`mt-3 ${h2}`}>Что говорят ученики</h2>
            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {testimonials.map((t) => (
                <figure key={t.name} className="rounded-[20px] border border-[rgba(229,195,138,0.18)] bg-[rgba(27,72,64,0.35)] p-6">
                  <blockquote className="text-body leading-relaxed text-lx-text">«{t.text}»</blockquote>
                  <figcaption className="mt-3 text-small text-[#E5C38A]">{t.name}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {/* FAQ */}
        <section id="faq" className="relative scroll-mt-4 bg-[linear-gradient(180deg,rgba(27,72,64,0)_0%,rgba(27,72,64,0.3)_30%,rgba(27,72,64,0.35)_100%)]">
          <div className={`mx-auto grid max-w-[1240px] gap-8 px-5 sm:gap-10 sm:px-8 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-16 ${sectionY}`}>
            <div className="relative">
              <Eyebrow>Вопросы</Eyebrow>
              <h2 className={`mt-3 ${h2}`}>Частые вопросы</h2>
              <p className={`mt-4 sm:mt-5 ${lead}`}>Не нашли ответ? <Link href="#contact" className="text-[#E5C38A] underline underline-offset-4 hover:text-[#F5E9D5]">Напишите</Link> — отвечу лично.</p>
              <OliveSprig className="mt-8 hidden h-[80px] w-[180px] opacity-80 lg:block" />
            </div>
            <FaqList items={faq} />
          </div>
        </section>

        {/* Contact form: the warmest, most lit place of the page */}
        <section id="contact" className="relative scroll-mt-4 overflow-hidden bg-[radial-gradient(60%_70%_at_12%_25%,rgba(229,195,138,0.2),transparent_65%),linear-gradient(180deg,rgba(33,69,58,0.85),rgba(17,49,44,0.95))]">
          <Fireflies className="hidden sm:block" count={5} />
          <div className={`relative mx-auto grid max-w-[1240px] gap-10 px-5 sm:gap-12 sm:px-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16 ${sectionY}`}>
            <div>
              <Eyebrow>Пробное занятие</Eyebrow>
              <h2 className={`mt-3 ${h2}`}>Начните с бесплатного пробного занятия</h2>
              <p className={`mt-4 sm:mt-5 ${lead}`}>
                Оставьте контактные данные, и мы договоримся об удобном времени, познакомимся, определим ваш уровень и обсудим цели обучения.
              </p>
              <ul className="mt-6 space-y-3 sm:mt-8">
                {["45 минут онлайн", "Знакомство и определение уровня", "Обсуждаем цели и составляем план", "Ни к чему не обязывает"].map((t) => (
                  <li key={t} className="flex items-center gap-3 text-[15.5px] text-lx-text">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#E5C38A]" strokeWidth={1.5} /> {t}
                  </li>
                ))}
              </ul>
              {/* A small still life of the studio: books, lamplight and an olive sprig */}
              <div className="relative mt-10 hidden items-end gap-4 lg:flex" aria-hidden="true">
                <GlowSpot className="-start-10 -top-16 h-[220px] w-[320px]" />
                <BookOpenText className="relative h-14 w-14 text-[#E5C38A]" strokeWidth={1.1} />
                <Lantern className="relative h-[110px] w-[68px]" />
                <OliveSprig className="relative h-[70px] w-[160px]" />
              </div>
            </div>
            <div className="rounded-[26px] border border-[rgba(229,195,138,0.28)] bg-[rgba(12,40,36,0.86)] p-5 shadow-[0_30px_80px_rgba(5,18,14,0.45),0_0_60px_rgba(229,195,138,0.1)] sm:p-9">
              {(submitted || error) && (
                <p role="status" className={`mb-6 flex items-start gap-3 rounded-xl border px-4 py-3 text-[15px] ${submitted ? "border-[rgba(159,216,174,0.45)] bg-[rgba(159,216,174,0.08)]" : "border-[rgba(240,169,156,0.5)] bg-[rgba(240,169,156,0.08)]"}`}>
                  {submitted ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-lx-success" /> : <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-lx-coral" />}
                  {submitted
                    ? "Спасибо! Заявка отправлена — я свяжусь с вами в течение дня."
                    : error === "validation" ? "Укажите имя и способ связи, чтобы отправить заявку."
                    : error === "rate" ? "С этого устройства уже отправлено несколько заявок. Если нужно что-то добавить — напишите, пожалуйста, в мессенджер." : "Не получилось отправить заявку. Попробуйте ещё раз или напишите в мессенджер."}
                </p>
              )}
              <InquiryForm />
            </div>
          </div>
        </section>

      </div>
      </main>

      {/* Footer: outside <main>, over its own solid background */}
      <footer className="relative z-10 border-t border-[rgba(229,195,138,0.14)] bg-[#0c2420] py-10 sm:py-12">
          <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-between gap-6 px-5 sm:px-8 md:flex-row md:items-start">
            <div className="flex flex-col items-center gap-1 md:items-start">
              <Logo />
              <span lang="he" dir="rtl" className="text-sm text-lx-muted">סטודיו לעברית</span>
            </div>
            <nav aria-label="Ссылки в подвале" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-small text-lx-muted">
              <Link href="#courses" className="hover:text-lx-text">Курсы</Link>
              <Link href="#platform" className="hover:text-lx-text">Платформа</Link>
              <Link href="#prices" className="hover:text-lx-text">Стоимость</Link>
              <Link href="#faq" className="hover:text-lx-text">Вопросы</Link>
              <Link href="#contact" className="hover:text-lx-text">Записаться</Link>
              <Link href="/login" className="hover:text-lx-text">Личный кабинет</Link>
              <Link href="/terms" className="hover:text-lx-text">Условия покупки</Link>
              <Link href="/privacy" className="hover:text-lx-text">Конфиденциальность</Link>
            </nav>
          </div>
          <p className="mt-8 text-center text-[13px] text-lx-muted/80 sm:mt-10">© {new Date().getFullYear()} LexIvrit · Студия иврита. Израиль.</p>
        </footer>
    </div>
  );
}
