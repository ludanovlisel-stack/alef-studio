# Алеф · Студия иврита — CLAUDE.md

## Стек и версии

- **Next.js 16** (App Router) — НЕ Tailwind config file, работает с Tailwind v4 через CSS
- **React 19** — Server Components по умолчанию, `"use client"` только где нужна интерактивность
- **TypeScript 5** — strict mode
- **Tailwind CSS 4** — использует `@import "tailwindcss"` и `@theme inline`, НЕ `tailwind.config.ts`
- **Prisma 7** — schema в `prisma/schema.prisma`, конфиг в `prisma7.config.ts`
- **NextAuth v5 beta** — конфиг в `src/auth/`
- **TipTap 3** — editor
- **Zod v4** — validation (API changed from v3)
- **Sonner** — toasts

## Структура папок

```
src/
  app/
    (auth)/          — страницы входа/выхода (не требуют auth)
    (teacher)/       — кабинет преподавателя (роль TEACHER)
    (student)/       — кабинет ученика (роль STUDENT)
    api/             — API routes
  auth/              — NextAuth config
  components/
    ui/              — базовые UI компоненты
    layout/          — Sidebar, Header, etc.
    teacher/         — компоненты для преподавателя
    student/         — компоненты для ученика
    lesson/          — редактор и просмотр уроков
    exercise/        — интерактивные упражнения
  lib/
    i18n/            — переводы (ru, he)
    utils.ts         — утилиты
  server/
    db/              — Prisma client singleton
    actions/         — Server Actions
    services/        — бизнес-логика
  types/             — TypeScript типы
  middleware.ts      — NextAuth middleware
```

## Правила разработки

### Интерфейс: навык UI/UX Pro Max (постоянное правило)
- При любой задаче, связанной с разработкой, изменением или проверкой пользовательского интерфейса
  (страницы, компоненты, цвета, шрифты, отступы, анимации, адаптивность, RTL, доступность),
  сначала используй навык **UI/UX Pro Max** (`ui-ux-pro-max:ui-ux-pro-max`) и следуй его рекомендациям.
- Единая дизайн-система проекта — в `design-system/` (когда утверждена); перед правкой интерфейса сверяйся с ней.
- Масштабные изменения дизайна — только после утверждения концепции пользователем.

### CSS / Tailwind v4
- НЕ используй `@apply` в компонентах — Tailwind v4 не поддерживает в CSS модулях
- Используй `@layer base` для базовых стилей в globals.css
- CSS переменные цветов: `hsl(var(--primary))` — не `var(--primary)` напрямую
- Utility-классы работают как обычно: `bg-primary`, `text-foreground`, etc.

### Server Actions
- Файлы в `src/server/actions/*.ts`
- Всегда проверяй роль через `auth()` в начале каждого action
- Используй `revalidatePath()` после изменений данных

### База данных
- Всегда используй soft delete (deletedAt, archivedAt)
- Изоляция данных: ученик видит только свои данные
- Порядок уроков: хранится в `LessonCoursePosition.position` или `LessonAssignment.position`

### Роли
- `TEACHER` — полный доступ к своим ученикам
- `STUDENT` — только свои данные
- Никогда не давать студенту доступ к другому студенту через URL/API

### Иврит
- RTL: добавляй `dir="rtl"` или класс `hebrew-text` для блоков на иврите
- Огласовки (никуд): класс `hebrew-nikud` для увеличенного размера текста
- Смешанный контент: `unicode-bidi: embed`

### Уровни иврита
```
ZERO → ALEF → ALEF_PLUS → BET → GIMEL → DALET → HE
```
YAEL/YAELNET — экзамен, а не уровень. Значение YAEL осталось в enum базы, но в интерфейсе и диагностике не используется.

### Диагностика
- Каждый уровень: 10 вопросов
- Порог перехода: 5/10 (правильных)
- При 4/10 или ниже — остановить

### Предпросмотр урока
- Режим preview НЕ сохраняет результаты в БД
- Флаг `isPreview: true` в `LessonAttempt` и `ExerciseAttempt`

## Переменные окружения

Смотри `.env.example`. Для разработки: `.env.local`

## Запуск

```bash
# 1. Настройка PostgreSQL (отдельно)
# 2. Инициализация
npm run setup

# Разработка
npm run dev
```

## Текущее состояние

Смотри `PROJECT_STATUS.md`
