export const dynamic = "force-dynamic"

import Link from "next/link";
import Image from "next/image";
import { db } from "@/server/db";
import {
  ArrowRight, BookOpen, Calendar, CheckCircle2, Globe, Heart, Infinity as InfinityIcon,
  MessageCircle, PlayCircle, Sparkles, Star, Users, Flower2, Gift,
} from "lucide-react";
import { SceneBackdrop } from "@/components/brand/SceneBackdrop";
import { Logo } from "@/components/brand/Logo";
import { FoxCompanion } from "@/components/brand/FoxCompanion";
import { Reveal } from "@/components/brand/Reveal";
import { Lantern, ProgramOrb, RouteVignette, type VignetteKind } from "@/components/brand/Illustrations";

async function getSiteSettings() {
  const settings = await db.siteSettings.findMany({
    where: { key: { startsWith: "site." } },
  });

  const result: Record<string, string> = {};
  for (const s of settings) {
    result[s.key] = s.value as string;
  }
  return result;
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ submitted?: string; error?: string }> }) {
  let settings: Record<string, string> = {};
  try {
    settings = await getSiteSettings();
  } catch {
    // DB not yet set up
  }
  const { submitted, error } = await searchParams;

  const description = settings["site.description"] ?? "Индивидуальные уроки иврита для русскоязычных взрослых и детей от 6 лет";

  const courses: Array<{ title: string; level: string; description: string; kind: VignetteKind; features: string[] }> = [
    {
      title: "Иврит с нуля",
      level: "А0",
      description: "Алфавит, чтение, первые слова и диалоги. Уже через несколько занятий вы читаете простые слова.",
      kind: "arches",
      features: ["Алфавит и произношение", "Первые слова и фразы", "Простые диалоги", "Основы грамматики"],
    },
    {
      title: "Разговорный иврит",
      level: "Алеф — Бет",
      description: "Живой иврит для реальных ситуаций: бытовая лексика, диалоги и разговорные конструкции.",
      kind: "stairs",
      features: ["Повседневные диалоги", "Расширение словарного запаса", "Грамматические конструкции", "Разговорная практика"],
    },
    {
      title: "Подготовка к экзаменам",
      level: "Гимель — Хей",
      description: "Целенаправленная подготовка к YAEL / YAELNET с практикой всех форматов заданий.",
      kind: "city",
      features: ["Форматы YAEL/YAELNET", "Тренировочные тесты", "Академическая лексика", "Письменные задания"],
    },
    {
      title: "Иврит для детей",
      level: "от 6 лет",
      description: "Уроки с картинками и интерактивными заданиями: буквы, чтение по слогам, первые фразы.",
      kind: "cube",
      features: ["Буквы и звуки в игре", "Чтение по слогам", "Короткие фразы и диалоги", "Миссии-приключения для 9–12 лет"],
    },
  ];

  const advantages = [
    { icon: Users, title: "Индивидуальный подход", description: "Каждый ученик — уникален. Программа составляется под ваш уровень, цели и темп." },
    { icon: Calendar, title: "Гибкое расписание", description: "Сколько занятий в неделю и в какое время — решаете вы. Онлайн из любой точки мира." },
    { icon: BookOpen, title: "Структурированная программа", description: "60-минутные уроки с чёткой структурой: теория, практика, домашняя работа." },
    { icon: Sparkles, title: "Современная платформа", description: "Личный кабинет, интерактивные упражнения, карточки, статистика прогресса." },
    { icon: Globe, title: "Опыт в Израиле", description: "Преподаватель живёт в Израиле — актуальный язык, современный иврит." },
    { icon: Heart, title: "Результат", description: "Реальные навыки: читать, понимать, говорить, писать на иврите." },
  ];

  const prices = [
    {
      title: "Разовое занятие",
      subtitle: "Чтобы попробовать или заниматься без обязательств",
      price: "70", oldPrice: null, perLesson: "за урок 60 минут", badge: null, highlight: false,
      features: ["Урок 60 минут онлайн", "Материалы и домашнее задание в личном кабинете", "Карточки и упражнения для практики"],
    },
    {
      title: "10 уроков",
      subtitle: "Для регулярных занятий",
      price: "630", oldPrice: "700", perLesson: "63 ₪ за урок · 1 урок в подарок", badge: "Популярный", highlight: true,
      features: ["Экономия 70 ₪", "Индивидуальная программа под ваши цели", "Расписание — как вам удобно", "Действует 3 месяца"],
    },
    {
      title: "Курс уровня — 20 уроков",
      subtitle: "Полный курс одного уровня: от Алефа до Хея",
      price: "1190", oldPrice: "1400", perLesson: "59,5 ₪ за урок · 3 урока в подарок", badge: "Выгоднее всего", highlight: false,
      features: ["Экономия 210 ₪", "Весь уровень от начала до конца", "Упражнения, карточки и тексты по каждому уроку", "Действует 6 месяцев"],
    },
  ];

  const steps = [
    { step: "א", title: "Диагностика", desc: "Определяем ваш уровень и цели обучения" },
    { step: "ב", title: "Программа", desc: "Составляем индивидуальный план занятий" },
    { step: "ג", title: "Уроки", desc: "60-минутные занятия онлайн, сколько раз в неделю — выбираете вы" },
    { step: "ד", title: "Практика", desc: "Домашние задания и карточки в личном кабинете" },
  ];

  const nav = [
    { href: "#top", label: "Главная" },
    { href: "#courses", label: "Курсы" },
    { href: "#how", label: "Форматы" },
    { href: "#teacher", label: "Преподаватель" },
    { href: "#prices", label: "Цены" },
  ];

  return (
    <div className="relative min-h-dvh overflow-x-clip text-lx-text" id="top">
      <SceneBackdrop variant="home" />

      {/* Navigation */}
      <header className="relative z-40">
        <div className="mx-auto flex max-w-[1400px] items-center gap-4 px-4 py-4 sm:px-8 lg:py-6">
          <Logo />
          <nav aria-label="Разделы сайта" className="lx-glass-public mx-auto hidden items-center gap-1 rounded-full p-1.5 lg:flex">
            {nav.map((n, i) => (
              <Link
                key={n.href}
                href={n.href}
                className={
                  i === 0
                    ? "rounded-full px-5 py-2 text-[14.5px] text-lx-text shadow-[inset_0_0_0_1px_rgba(246,230,204,0.4),0_0_16px_rgba(223,189,145,0.3)] bg-[rgba(246,230,204,0.12)]"
                    : "rounded-full px-4 py-2 text-[14.5px] text-lx-muted transition-colors hover:text-lx-text"
                }
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-2 lg:ms-0">
            <Link href="/login" className="inline-flex h-11 items-center gap-2 rounded-full px-3 text-[14.5px] text-lx-text hover:text-lx-cream sm:px-4">
              <Users className="h-[18px] w-[18px]" strokeWidth={1.5} /> Войти
            </Link>
            <Link href="#contact" data-paw className="lx-btn-sand hidden h-11 items-center gap-2 whitespace-nowrap rounded-full px-5 text-[14.5px] font-semibold sm:inline-flex">
              Начать обучение <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {(submitted || error) && (
        <div className="relative z-30 mx-auto max-w-[1400px] px-4 sm:px-8">
          <p role="status" className="lx-glass flex items-center gap-3 px-5 py-3 text-sm">
            {submitted ? <CheckCircle2 className="h-5 w-5 text-lx-success" /> : <MessageCircle className="h-5 w-5 text-lx-coral" />}
            {submitted
              ? "Спасибо! Заявка отправлена — я свяжусь с вами в течение дня."
              : error === "validation" ? "Укажите имя и email, чтобы отправить заявку." : "Не получилось отправить заявку. Попробуйте ещё раз или напишите в мессенджер."}
          </p>
        </div>
      )}

      {/* Hero */}
      <section className="relative z-10 mx-auto grid max-w-[1400px] items-end gap-6 px-4 pb-10 pt-6 sm:px-8 lg:min-h-[calc(100dvh-170px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:pb-16 lg:pt-10">
        <div className="lx-reveal max-w-[640px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.42em] text-lx-cream/90 sm:text-[12px]">Иврит · язык · культура · Израиль</p>
          <div className="relative mt-3 w-fit">
            <h1 className="font-display text-[68px] font-semibold italic leading-[0.95] text-transparent [font-size-adjust:none] bg-[linear-gradient(180deg,#fff7e6_10%,#f2d6a8_55%,#d6ad74)] bg-clip-text drop-shadow-[0_4px_24px_rgba(0,0,0,0.35)] sm:text-[92px] lg:text-[112px]">
              LexIvrit
            </h1>
            {/* The orbit around the name */}
            <svg viewBox="0 0 520 150" className="pointer-events-none absolute -inset-x-8 -top-4 h-[130%] w-[calc(100%+4rem)]" aria-hidden="true">
              <ellipse cx="260" cy="80" rx="250" ry="52" fill="none" stroke="url(#hero-orbit)" strokeWidth="1.6" transform="rotate(-6 260 80)" />
              <defs>
                <linearGradient id="hero-orbit" x1="0" x2="1">
                  <stop offset="0" stopColor="#f6dcaa" stopOpacity="0" />
                  <stop offset="0.55" stopColor="#f6dcaa" stopOpacity="0.4" />
                  <stop offset="0.92" stopColor="#fff1d0" />
                  <stop offset="1" stopColor="#f6dcaa" stopOpacity="0.2" />
                </linearGradient>
                <radialGradient id="hero-spark"><stop offset="0" stopColor="#fff" /><stop offset="0.3" stopColor="#ffe2a8" /><stop offset="1" stopColor="#ffe2a8" stopOpacity="0" /></radialGradient>
              </defs>
              <circle cx="488" cy="34" r="14" fill="url(#hero-spark)" />
            </svg>
          </div>
          <p className="mt-5 font-display text-[30px] leading-[1.15] text-lx-text sm:text-[36px]">
            Изучение иврита
            <br />
            для жизни, учёбы и работы
            <br />
            в Израиле
          </p>
          <p className="mt-4 max-w-[46ch] text-[16px] leading-relaxed text-lx-muted">{description}</p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="#contact" data-paw className="lx-btn-sand inline-flex h-[54px] items-center gap-2.5 rounded-full px-7 text-[16px] font-semibold">
              Начать обучение <ArrowRight className="h-5 w-5" />
            </Link>
            <Link href="#how" className="lx-btn-ghost inline-flex h-[54px] items-center gap-2.5 rounded-full px-6 text-[15px]">
              <PlayCircle className="h-6 w-6 text-lx-cream" strokeWidth={1.4} /> Как проходят уроки
            </Link>
          </div>

          <ul className="mt-9 grid max-w-[520px] grid-cols-3 divide-x divide-[rgba(246,230,204,0.22)] text-center">
            {[
              { icon: Flower2, text: "Индивидуальный\nподход" },
              { icon: InfinityIcon, text: "Гибкие\nформаты" },
              { icon: Star, text: "От нуля\nдо продвинутого" },
            ].map((f) => (
              <li key={f.text} className="flex flex-col items-center gap-2 px-2">
                <f.icon className="h-7 w-7 text-lx-sand" strokeWidth={1.3} />
                <span className="whitespace-pre-line text-[13.5px] leading-snug text-lx-cream/90">{f.text}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* The fox on its ledge, with the lantern */}
        <div className="relative hidden h-full min-h-[340px] lg:block">
          <div className="absolute bottom-0 end-[4%] w-[min(560px,100%)]">
            <div className="absolute -bottom-6 left-[6%] right-[2%] h-24 rounded-[50%] bg-[radial-gradient(closest-side,rgba(6,30,32,0.85),transparent)]" aria-hidden="true" />
            <div className="relative flex items-end">
              <FoxCompanion width={470} priority className="relative z-10" />
              <Lantern className="relative z-10 -ms-6 mb-4 h-[130px] w-[80px] shrink-0" />
            </div>
          </div>
        </div>
      </section>

      {/* Directions */}
      <section id="courses" className="relative z-10 mx-auto max-w-[1400px] scroll-mt-6 px-4 pb-16 sm:px-8">
        <Reveal className="text-center">
          <p className="flex items-center justify-center gap-3 text-[11px] font-semibold uppercase tracking-[0.42em] text-lx-cream/90">
            <span className="h-px w-16 bg-[linear-gradient(90deg,transparent,rgba(246,230,204,0.6))]" aria-hidden="true" />
            Направления обучения
            <span className="h-px w-16 bg-[linear-gradient(90deg,rgba(246,230,204,0.6),transparent)]" aria-hidden="true" />
          </p>
          <h2 className="mt-2 text-[40px] text-lx-text sm:text-[46px]">Выберите свой маршрут</h2>
          <p className="mx-auto mt-2 max-w-[52ch] text-[15px] text-lx-muted">Выберите подходящий курс — или мы определим уровень на первом занятии</p>
        </Reveal>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {courses.map((c, i) => (
            <Reveal key={c.title} delay={i * 70} className="h-full">
              <article className="lx-glass-public lx-rim group flex h-full flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-1">
                <div className="relative h-[150px] overflow-hidden">
                  <RouteVignette kind={c.kind} className="transition-transform duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,rgba(8,52,55,0.9))]" />
                  <span className="absolute start-3 top-3 rounded-full border border-[rgba(246,230,204,0.4)] bg-[rgba(4,31,36,0.55)] px-2.5 py-1 text-[11.5px] font-medium text-lx-cream backdrop-blur">{c.level}</span>
                </div>
                <div className="flex flex-1 flex-col p-5 pt-1">
                  <h3 className="text-[26px] text-lx-text">{c.title}</h3>
                  <p className="mt-1.5 text-[14px] leading-snug text-lx-muted">{c.description}</p>
                  <ul className="mt-3 space-y-1.5">
                    {c.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-[13.5px] text-lx-cream/90">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-lx-sand" strokeWidth={1.5} /> {f}
                      </li>
                    ))}
                  </ul>
                  <Link href="#contact" className="mt-auto flex items-center justify-between gap-2 pt-5 text-[14px] text-lx-cream" aria-label={`Записаться: ${c.title}`}>
                    Записаться
                    <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[rgba(246,230,204,0.6)] transition-colors group-hover:bg-[rgba(246,230,204,0.14)]">
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </Link>
                </div>
              </article>
            </Reveal>
          ))}
        </div>

        {/* Individual programme */}
        <Reveal className="mt-6">
          <div className="lx-glass-public lx-rim grid items-center gap-4 p-6 md:grid-cols-[240px_minmax(0,1fr)_auto] md:p-8">
            <ProgramOrb className="mx-auto h-[150px] w-[220px]" />
            <div>
              <h2 className="text-[34px] text-lx-text sm:text-[40px]">Индивидуальная программа</h2>
              <p className="mt-2 max-w-[44ch] text-[16px] text-lx-muted">Обучение, которое подстраивается под ваши цели, уровень и темп</p>
            </div>
            <ul className="space-y-2.5">
              {["Определим ваш уровень", "Составим личный план", "Отслеживаем прогресс", "Корректируем программу"].map((t) => (
                <li key={t} className="flex items-center gap-3 text-[15px] text-lx-cream">
                  <CheckCircle2 className="h-5 w-5 text-lx-sand" strokeWidth={1.5} /> {t}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </section>

      {/* Teacher */}
      <section id="teacher" className="relative z-10 mx-auto max-w-[1200px] scroll-mt-6 px-4 pb-16 sm:px-8">
        <Reveal>
          <div className="lx-glass lx-rim grid items-start gap-8 p-6 sm:p-10 md:grid-cols-[240px_minmax(0,1fr)]">
            <div className="flex flex-col items-center text-center">
              <div className="relative">
                <span className="absolute -inset-3 rounded-full bg-[conic-gradient(from_200deg,rgba(246,220,170,0.7),rgba(131,198,190,0.2),rgba(246,220,170,0.7))] blur-[2px]" aria-hidden="true" />
                <Image
                  src="/teacher-lisel-2026.jpg"
                  alt="Лисэль — преподаватель иврита"
                  width={200}
                  height={200}
                  className="relative h-44 w-44 rounded-full border-2 border-[rgba(246,230,204,0.7)] object-cover"
                />
              </div>
              <h3 className="mt-5 text-[30px] text-lx-text">Лисэль</h3>
              <p className="text-sm text-lx-muted">можно коротко — Лиса</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.36em] text-lx-sand">О преподавателе</p>
              <h2 className="mt-2 text-[34px] leading-tight text-lx-text sm:text-[40px]">Преподаватель иврита, переводчик и создатель студии LexIvrit</h2>
              <div className="mt-5 space-y-4 text-[15.5px] leading-relaxed text-lx-muted">
                <p>Меня зовут Лисэль, но можно коротко — Лиса. Я помогаю русскоязычным ученикам освоить иврит, преодолеть языковой барьер и почувствовать себя увереннее в Израиле.</p>
                <p>Я занимаюсь и со взрослыми, и с детьми от 6 лет. Для детей уроки проходят в игровой форме — с картинками, играми и интерактивными заданиями, чтобы иврит был в радость.</p>
                <p>Я верю, что не существует одной универсальной методики, подходящей абсолютно всем. Именно поэтому для каждого ученика я составляю индивидуальную программу, учитывая его цели, уровень подготовки, интересы и темп обучения.</p>
                <p>На моих занятиях мы не просто учим слова и грамматические правила, а разбираемся в логике языка, много практикуемся и постепенно учимся использовать иврит в повседневной жизни.</p>
                <p>Мне важно, чтобы каждый ученик чувствовал себя комфортно, не боялся ошибаться и видел собственный прогресс. Ведь изучение языка может быть интересным, понятным и увлекательным — даже если раньше казалось, что иврит невозможно выучить.</p>
              </div>
              <Link href="#contact" data-paw className="lx-btn-sand mt-7 inline-flex h-12 items-center gap-2 rounded-full px-6 text-[15px] font-semibold">
                Записаться на пробное занятие <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      {/* How it works */}
      <section id="how" className="relative z-10 mx-auto max-w-[1300px] scroll-mt-6 px-4 pb-16 sm:px-8">
        <Reveal className="text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.42em] text-lx-cream/90">Форматы</p>
          <h2 className="mt-2 text-[40px] text-lx-text">Как проходят занятия</h2>
        </Reveal>
        <ol className="relative mt-10 grid gap-6 md:grid-cols-4">
          <span className="pointer-events-none absolute inset-x-[12%] top-[38px] hidden h-px bg-[linear-gradient(90deg,transparent,rgba(246,220,170,0.6),rgba(246,220,170,0.6),transparent)] md:block" aria-hidden="true" />
          {steps.map((s, i) => (
            <Reveal key={s.title} delay={i * 80} className="text-center">
              <li className="list-none">
                <span className="relative mx-auto flex h-[78px] w-[78px] items-center justify-center rounded-t-[40px] rounded-b-[14px] border-2 border-lx-sand bg-[rgba(8,52,55,0.85)] font-hebrew text-[38px] text-lx-cream shadow-[0_0_22px_rgba(223,189,145,0.35),inset_0_0_22px_rgba(131,198,190,0.25)]" aria-hidden="true">
                  {s.step}
                </span>
                <h3 className="mt-4 text-[26px] text-lx-text">{s.title}</h3>
                <p className="mx-auto mt-1 max-w-[26ch] text-[14.5px] text-lx-muted">{s.desc}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* Advantages */}
      <section id="about" className="relative z-10 mx-auto max-w-[1300px] scroll-mt-6 px-4 pb-16 sm:px-8">
        <Reveal className="text-center">
          <h2 className="text-[40px] text-lx-text">Почему LexIvrit</h2>
          <p className="mx-auto mt-2 max-w-[52ch] text-[15px] text-lx-muted">Эффективное обучение основано на системном подходе и постоянной практике</p>
        </Reveal>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {advantages.map((a, i) => (
            <Reveal key={a.title} delay={(i % 3) * 70}>
              <div className="lx-glass-public h-full p-6">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[rgba(246,230,204,0.3)] bg-[rgba(246,230,204,0.07)]">
                  <a.icon className="h-6 w-6 text-lx-sand" strokeWidth={1.4} />
                </span>
                <h3 className="mt-4 text-[24px] text-lx-text">{a.title}</h3>
                <p className="mt-1 text-[14.5px] leading-relaxed text-lx-muted">{a.description}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="prices" className="relative z-10 mx-auto max-w-[1300px] scroll-mt-6 px-4 pb-16 sm:px-8">
        <Reveal className="text-center">
          <h2 className="text-[40px] text-lx-text">Стоимость занятий</h2>
          <p className="mx-auto mt-2 max-w-[60ch] text-[15px] text-lx-muted">
            Занимайтесь в своём темпе: сколько раз в неделю — решаете вы. Чем больше пакет, тем больше уроков в подарок.
          </p>
        </Reveal>

        <Reveal className="mt-6">
          <div className="lx-glass-public mx-auto flex max-w-3xl flex-col items-center gap-3 px-6 py-4 text-center sm:flex-row sm:text-start">
            <Gift className="h-7 w-7 shrink-0 text-lx-sand" strokeWidth={1.4} />
            <p className="text-[15px]">
              <span className="font-semibold text-lx-text">Первое занятие — бесплатно.</span>{" "}
              <span className="text-lx-muted">45 минут знакомства: вместе пройдём диагностику уровня, обсудим цели и составим план.</span>
            </p>
          </div>
        </Reveal>

        <div className="mt-6 grid items-stretch gap-5 md:grid-cols-3">
          {prices.map((p, i) => (
            <Reveal key={p.title} delay={i * 80} className="h-full">
              <div className={`relative flex h-full flex-col p-7 ${p.highlight ? "lx-glass lx-rim shadow-[0_0_0_1px_rgba(246,220,170,0.55),0_0_40px_rgba(223,189,145,0.25)] md:-translate-y-2" : "lx-glass-public"}`}>
                {p.badge && (
                  <span className={`absolute -top-3 start-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold rtl:translate-x-1/2 ${p.highlight ? "lx-btn-sand" : "border border-[rgba(246,230,204,0.4)] bg-[rgba(4,31,36,0.85)] text-lx-cream"}`}>
                    {p.badge}
                  </span>
                )}
                <h3 className="text-[26px] text-lx-text">{p.title}</h3>
                <p className="text-sm text-lx-muted">{p.subtitle}</p>
                <div className="mt-5 flex items-baseline gap-2">
                  <span className="font-display text-[46px] font-semibold leading-none text-lx-cream [font-size-adjust:none]">{p.price} ₪</span>
                  {p.oldPrice && <span className="text-lx-muted line-through">{p.oldPrice} ₪</span>}
                </div>
                <p className="mt-1 text-sm font-medium text-lx-sand">{p.perLesson}</p>
                <ul className="mt-6 flex-1 space-y-2">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-[14px] text-lx-cream/90">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-lx-sand" strokeWidth={1.5} /> {f}
                    </li>
                  ))}
                </ul>
                <Link href="#contact" className={`mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-semibold ${p.highlight ? "lx-btn-sand" : "lx-btn-ghost"}`}>
                  Записаться
                </Link>
              </div>
            </Reveal>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-lx-muted">
          Пакет из 10 уроков действует 3 месяца, курс из 20 уроков — 6 месяцев. Все занятия онлайн, 60 минут.
        </p>
      </section>

      {/* Contact form */}
      <section id="contact" className="relative z-10 mx-auto max-w-[760px] scroll-mt-6 px-4 pb-20 sm:px-8">
        <Reveal>
          <div className="lx-glass lx-rim p-6 sm:p-10">
            <div className="text-center">
              <MessageCircle className="mx-auto h-9 w-9 text-lx-sand" strokeWidth={1.3} />
              <h2 className="mt-3 text-[40px] text-lx-text">Записаться на занятие</h2>
              <p className="mx-auto mt-2 max-w-[48ch] text-[15px] text-lx-muted">
                Оставьте заявку, и я свяжусь с вами в течение дня, чтобы назначить бесплатное пробное занятие
              </p>
            </div>
            <InquiryForm />
          </div>
        </Reveal>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-[rgba(246,230,204,0.14)] bg-[rgba(4,31,36,0.82)] py-10 backdrop-blur">
        <div className="mx-auto flex max-w-[1300px] flex-col items-center justify-between gap-5 px-4 sm:px-8 md:flex-row">
          <div className="flex flex-col items-center gap-1 md:items-start">
            <Logo />
            <span lang="he" dir="rtl" className="text-sm text-lx-muted">סטודיו לעברית</span>
          </div>
          <nav aria-label="Ссылки в подвале" className="flex items-center gap-6 text-sm text-lx-muted">
            <Link href="/login" className="hover:text-lx-text">Личный кабинет</Link>
            <Link href="#courses" className="hover:text-lx-text">Курсы</Link>
            <Link href="#contact" className="hover:text-lx-text">Контакты</Link>
          </nav>
        </div>
        <p className="mt-8 text-center text-xs text-lx-muted/80">© {new Date().getFullYear()} LexIvrit · Студия иврита. Израиль.</p>
      </footer>
    </div>
  );
}

const field =
  "w-full rounded-2xl border border-[rgba(246,230,204,0.24)] bg-[rgba(4,31,36,0.55)] px-4 py-3 text-[15px] text-lx-text placeholder:text-[#9fbcb6] focus:border-[rgba(246,230,204,0.65)] focus:outline-none focus:ring-2 focus:ring-[rgba(223,189,145,0.3)]";

function InquiryForm() {
  return (
    <form action="/api/inquiry" method="POST" className="mt-8 space-y-4 text-start">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="inq-name" className="mb-1.5 block text-sm font-medium text-lx-cream">Ваше имя *</label>
          <input id="inq-name" name="name" required className={field} placeholder="Имя" autoComplete="name" />
        </div>
        <div>
          <label htmlFor="inq-email" className="mb-1.5 block text-sm font-medium text-lx-cream">Email *</label>
          <input id="inq-email" name="email" type="email" required className={field} placeholder="ваш@email.com" autoComplete="email" />
        </div>
      </div>
      <div>
        <label htmlFor="inq-phone" className="mb-1.5 block text-sm font-medium text-lx-cream">Телефон / WhatsApp / Telegram</label>
        <input id="inq-phone" name="phone" className={field} placeholder="+972 50 000 0000" autoComplete="tel" />
      </div>
      <div>
        <label htmlFor="inq-level" className="mb-1.5 block text-sm font-medium text-lx-cream">Ваш уровень иврита</label>
        <select id="inq-level" name="level" className={field}>
          <option value="zero">С нуля — не знаю ни одной буквы</option>
          <option value="alef">Знаю алфавит, немного читаю</option>
          <option value="bet">Понимаю простые тексты</option>
          <option value="gimel">Могу общаться на бытовые темы</option>
          <option value="exam">Готовлюсь к YAEL / YAELNET</option>
          <option value="ребёнок (от 6 лет)">Записываю ребёнка (от 6 лет)</option>
        </select>
      </div>
      <div>
        <label htmlFor="inq-goals" className="mb-1.5 block text-sm font-medium text-lx-cream">Цель обучения</label>
        <textarea id="inq-goals" name="goals" rows={3} className={`${field} resize-none`} placeholder="Расскажите немного о себе и ваших целях..." />
      </div>
      <button type="submit" data-paw className="lx-btn-sand flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold">
        Отправить заявку <ArrowRight className="h-5 w-5" />
      </button>
    </form>
  );
}
