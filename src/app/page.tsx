export const dynamic = "force-dynamic"

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { db } from "@/server/db";
import {
  BookOpen, Users, Calendar, Star, ArrowRight,
  CheckCircle, Globe, Sparkles, Clock, GraduationCap,
  MessageCircle, Heart,
} from "lucide-react";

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

export default async function HomePage() {
  let settings: Record<string, string> = {};
  try {
    settings = await getSiteSettings();
  } catch {
    // DB not yet set up
  }

  const title = settings["site.title"] ?? "Алеф · Студия иврита";
  const subtitle = settings["site.subtitle"] ?? "Профессиональное обучение ивриту с индивидуальным подходом";
  const description = settings["site.description"] ?? "Индивидуальные уроки иврита для русскоязычных взрослых";

  const courses = [
    {
      title: "Иврит с нуля",
      level: "Полный ноль",
      description: "Начнём с алфавита и основных фраз. Уже через несколько занятий вы сможете читать и понимать простые слова.",
      icon: "א",
      color: "from-blue-500 to-indigo-500",
      features: ["Алфавит и произношение", "Первые слова и фразы", "Простые диалоги", "Основы грамматики"],
    },
    {
      title: "Разговорный иврит",
      level: "Алеф — Бет",
      description: "Развиваем навыки живого общения на иврите. Учим бытовую лексику, диалоги и разговорные конструкции.",
      icon: "ב",
      color: "from-violet-500 to-purple-500",
      features: ["Повседневные диалоги", "Расширение словарного запаса", "Грамматические конструкции", "Разговорная практика"],
    },
    {
      title: "Подготовка к экзаменам",
      level: "Гимель — YAEL",
      description: "Целенаправленная подготовка к сдаче YAEL / YAELNET с практикой всех форматов заданий.",
      icon: "ג",
      color: "from-pink-500 to-rose-500",
      features: ["Форматы YAEL/YAELNET", "Тренировочные тесты", "Академическая лексика", "Письменные задания"],
    },
  ];

  const advantages = [
    {
      icon: Users,
      title: "Индивидуальный подход",
      description: "Каждый ученик — уникален. Программа составляется под ваш уровень, цели и темп.",
    },
    {
      icon: Calendar,
      title: "Гибкое расписание",
      description: "Занятия в удобное время, 2–3 раза в неделю. Онлайн из любой точки мира.",
    },
    {
      icon: BookOpen,
      title: "Структурированная программа",
      description: "60-минутные уроки с чёткой структурой: теория, практика, домашняя работа.",
    },
    {
      icon: Sparkles,
      title: "Современная платформа",
      description: "Личный кабинет, интерактивные упражнения, карточки, статистика прогресса.",
    },
    {
      icon: Globe,
      title: "Опыт в Израиле",
      description: "Преподаватель живёт в Израиле — актуальный язык, современный иврит.",
    },
    {
      icon: Heart,
      title: "Результат",
      description: "Реальные навыки: читать, понимать, говорить, писать на иврите.",
    },
  ];

  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <header className="sticky top-0 z-50 bg-white/90 dark:bg-gray-950/90 backdrop-blur-sm border-b">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl font-bold text-violet-600">א</span>
            <div>
              <span className="font-bold">Алеф</span>
              <span className="text-muted-foreground text-sm ml-1.5">· Студия иврита</span>
            </div>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <Link href="#courses" className="text-muted-foreground hover:text-foreground transition-colors">Курсы</Link>
            <Link href="#about" className="text-muted-foreground hover:text-foreground transition-colors">О студии</Link>
            <Link href="#contact" className="text-muted-foreground hover:text-foreground transition-colors">Запись</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Войти</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="#contact">
                Записаться
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-violet-50 via-white to-indigo-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 py-20 md:py-32">
        <div className="absolute inset-0 opacity-5">
          <div className="absolute top-20 left-10 text-9xl font-bold text-violet-600 select-none">א</div>
          <div className="absolute bottom-20 right-10 text-9xl font-bold text-indigo-600 select-none">ב</div>
          <div className="absolute top-40 right-32 text-7xl font-bold text-pink-600 select-none">ג</div>
        </div>
        <div className="max-w-6xl mx-auto px-4 relative">
          <div className="max-w-3xl">
            <Badge className="mb-6 bg-violet-100 text-violet-700 border-violet-200">
              <Sparkles className="h-3 w-3 mr-1" />
              Индивидуальное обучение · אלף · סטודיו לעברית
            </Badge>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight leading-tight">
              {title}
            </h1>
            <p className="mt-6 text-xl text-muted-foreground leading-relaxed max-w-2xl">
              {subtitle}
            </p>
            <p className="mt-4 text-lg text-muted-foreground max-w-xl">
              {description}
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Button asChild size="xl" className="shadow-lg shadow-violet-200">
                <Link href="#contact">
                  Записаться на пробное занятие
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Link>
              </Button>
              <Button asChild size="xl" variant="outline">
                <Link href="#courses">Узнать о курсах</Link>
              </Button>
            </div>
            <div className="mt-10 flex flex-wrap gap-6">
              {[
                { icon: Star, text: "Занятия с нуля" },
                { icon: Clock, text: "60 мин / занятие" },
                { icon: GraduationCap, text: "Подготовка к YAEL" },
              ].map((item) => (
                <div key={item.text} className="flex items-center gap-2 text-sm text-muted-foreground">
                  <item.icon className="h-4 w-4 text-violet-600" />
                  {item.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Courses */}
      <section id="courses" className="py-20 bg-white dark:bg-gray-950">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold">Направления обучения</h2>
            <p className="mt-4 text-muted-foreground max-w-2xl mx-auto">
              Выберите подходящий курс или мы определим уровень на первом занятии
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {courses.map((course) => (
              <Card key={course.title} className="overflow-hidden hover:shadow-lg transition-shadow group">
                <div className={`bg-gradient-to-br ${course.color} p-8 text-white relative`}>
                  <div className="text-6xl font-bold opacity-20 absolute right-4 top-4 select-none hebrew-text">
                    {course.icon}
                  </div>
                  <Badge className="bg-white/20 text-white border-0 mb-3">
                    {course.level}
                  </Badge>
                  <h3 className="text-xl font-bold">{course.title}</h3>
                  <p className="text-white/80 text-sm mt-2 leading-relaxed">
                    {course.description}
                  </p>
                </div>
                <CardContent className="p-6">
                  <ul className="space-y-2">
                    {course.features.map((f) => (
                      <li key={f} className="flex items-center gap-2 text-sm">
                        <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Button asChild className="w-full mt-4" variant="outline">
                    <Link href="#contact">Записаться</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Advantages */}
      <section id="about" className="py-20 bg-muted/30">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold">Почему студия Алеф?</h2>
            <p className="mt-4 text-muted-foreground max-w-2xl mx-auto">
              Эффективное обучение основано на системном подходе и постоянной практике
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {advantages.map((adv) => (
              <Card key={adv.title} className="p-6 hover:shadow-md transition-shadow">
                <div className="p-3 rounded-xl bg-violet-50 dark:bg-violet-950/30 w-fit mb-4">
                  <adv.icon className="h-5 w-5 text-violet-600" />
                </div>
                <h3 className="font-semibold mb-2">{adv.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{adv.description}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20 bg-white dark:bg-gray-950">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold">Как проходят занятия</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              { step: "1", title: "Диагностика", desc: "Определяем ваш уровень и цели обучения" },
              { step: "2", title: "Программа", desc: "Составляем индивидуальный план занятий" },
              { step: "3", title: "Уроки", desc: "60-минутные занятия 2 раза в неделю онлайн" },
              { step: "4", title: "Практика", desc: "Домашние задания и карточки в личном кабинете" },
            ].map((item) => (
              <div key={item.step} className="text-center">
                <div className="w-14 h-14 rounded-full bg-violet-100 dark:bg-violet-950/30 flex items-center justify-center mx-auto mb-4">
                  <span className="text-xl font-bold text-violet-600">{item.step}</span>
                </div>
                <h3 className="font-semibold mb-2">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact form */}
      <section id="contact" className="py-20 bg-gradient-to-br from-violet-600 to-indigo-600 text-white">
        <div className="max-w-2xl mx-auto px-4 text-center">
          <MessageCircle className="h-10 w-10 mx-auto mb-4 opacity-80" />
          <h2 className="text-3xl font-bold mb-4">Записаться на занятие</h2>
          <p className="text-violet-100 mb-8">
            Оставьте заявку, и я свяжусь с вами в течение дня, чтобы назначить пробное занятие
          </p>
          <InquiryForm />
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-950 text-gray-400 py-12">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-2xl font-bold text-violet-400">א</span>
              <div>
                <div className="font-bold text-white">Алеф · Студия иврита</div>
                <div className="text-sm">אלף · סטודיו לעברית</div>
              </div>
            </div>
            <div className="flex items-center gap-6 text-sm">
              <Link href="/login" className="hover:text-white transition-colors">Личный кабинет</Link>
              <Link href="#courses" className="hover:text-white transition-colors">Курсы</Link>
              <Link href="#contact" className="hover:text-white transition-colors">Контакты</Link>
            </div>
          </div>
          <div className="mt-8 pt-8 border-t border-gray-800 text-center text-xs">
            © {new Date().getFullYear()} Алеф · Студия иврита. Израиль.
          </div>
        </div>
      </footer>
    </div>
  );
}

function InquiryForm() {
  return (
    <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-8">
      <form action="/api/inquiry" method="POST" className="space-y-4 text-left">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-violet-100 mb-1">Ваше имя *</label>
            <input
              name="name"
              required
              className="w-full px-4 py-2.5 rounded-lg bg-white/10 border border-white/20 text-white placeholder:text-violet-200 focus:outline-none focus:border-white"
              placeholder="Имя"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-violet-100 mb-1">Email *</label>
            <input
              name="email"
              type="email"
              required
              className="w-full px-4 py-2.5 rounded-lg bg-white/10 border border-white/20 text-white placeholder:text-violet-200 focus:outline-none focus:border-white"
              placeholder="ваш@email.com"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-violet-100 mb-1">Телефон / WhatsApp / Telegram</label>
          <input
            name="phone"
            className="w-full px-4 py-2.5 rounded-lg bg-white/10 border border-white/20 text-white placeholder:text-violet-200 focus:outline-none focus:border-white"
            placeholder="+972 50 000 0000"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-violet-100 mb-1">Ваш уровень иврита</label>
          <select
            name="level"
            className="w-full px-4 py-2.5 rounded-lg bg-white/10 border border-white/20 text-white focus:outline-none focus:border-white"
          >
            <option value="zero" className="text-gray-900">С нуля — не знаю ни одной буквы</option>
            <option value="alef" className="text-gray-900">Знаю алфавит, немного читаю</option>
            <option value="bet" className="text-gray-900">Понимаю простые тексты</option>
            <option value="gimel" className="text-gray-900">Могу общаться на бытовые темы</option>
            <option value="exam" className="text-gray-900">Готовлюсь к YAEL / YAELNET</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-violet-100 mb-1">Цель обучения</label>
          <textarea
            name="goals"
            rows={3}
            className="w-full px-4 py-2.5 rounded-lg bg-white/10 border border-white/20 text-white placeholder:text-violet-200 focus:outline-none focus:border-white resize-none"
            placeholder="Расскажите немного о себе и ваших целях..."
          />
        </div>
        <button
          type="submit"
          className="w-full bg-white text-violet-700 font-semibold py-3 rounded-lg hover:bg-violet-50 transition-colors"
        >
          Отправить заявку
        </button>
      </form>
    </div>
  );
}
