# Алеф · Студия иврита

Полноценная образовательная платформа для преподавания иврита русскоязычным ученикам.

## Стек

- **Next.js 16** (App Router) · React 19 · TypeScript 5
- **Tailwind CSS v4** · shadcn/ui · Lucide Icons
- **Prisma 7** + PostgreSQL (Supabase)
- **NextAuth v5** (JWT, роли TEACHER / STUDENT)
- **TipTap 3** — редактор уроков единым полотном
- **Sonner** — уведомления · **Zod v4** — валидация

---

## Быстрый старт (локальная разработка)

### 1. Клонировать репозиторий

```bash
git clone https://github.com/<ваш-аккаунт>/alef-studio.git
cd alef-studio
```

### 2. Установить зависимости

```bash
npm install
```

> `postinstall` автоматически выполняет `prisma generate`.

### 3. Создать `.env.local`

Скопируйте `.env.example` → `.env.local` и заполните переменные:

```bash
cp .env.example .env.local
```

Минимальный набор для запуска:

```
DATABASE_URL="..."        # строка подключения к Supabase (transaction mode)
DIRECT_URL="..."          # прямое подключение (только для миграций)
NEXTAUTH_SECRET="..."     # openssl rand -base64 32
NEXTAUTH_URL="http://localhost:3000"
INITIAL_TEACHER_EMAIL="ludanovliza@gmail.com"
INITIAL_TEACHER_PASSWORD="надёжный-пароль"
```

### 4. Настроить базу данных (Supabase)

1. Перейдите на [supabase.com](https://supabase.com) → **New project**.
2. В разделе **Settings → Database** скопируйте:
   - **Transaction pooler** (порт 6543) → `DATABASE_URL`
   - **Session pooler** или **Direct connection** (порт 5432) → `DIRECT_URL`
3. Добавьте `?pgbouncer=true&connection_limit=1` в конец `DATABASE_URL` (transaction pooler требует этого).
4. Вставьте обе строки в `.env.local`.

### 5. Применить миграции и заполнить начальными данными

```bash
npm run db:deploy    # применяет все миграции (использует DIRECT_URL)
npm run db:seed      # создаёт первого преподавателя и тестовые данные
```

Для локальной разработки с автосозданием миграций:

```bash
npm run db:migrate   # prisma migrate dev
```

### 6. Запустить в режиме разработки

```bash
npm run dev
```

Откройте [http://localhost:3000](http://localhost:3000).

Войдите как преподаватель: `INITIAL_TEACHER_EMAIL` / `INITIAL_TEACHER_PASSWORD`.

---

## Полезные команды

| Команда | Описание |
|---|---|
| `npm run dev` | Запуск в режиме разработки |
| `npm run build` | Сборка продакшн (включает `prisma generate`) |
| `npm run typecheck` | Проверка типов TypeScript |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Создать и применить новую миграцию (dev) |
| `npm run db:deploy` | Применить миграции (prod / Vercel) |
| `npm run db:seed` | Заполнить тестовыми данными |
| `npm run db:studio` | Prisma Studio (визуальный просмотр БД) |

---

## Деплой на Vercel

### 1. Подготовить репозиторий на GitHub

```bash
# Настроить git-пользователя (один раз)
git config --global user.email "your@email.com"
git config --global user.name "Your Name"

# Первый коммит
git add .
git commit -m "Initial commit"

# Подключить GitHub (создайте репозиторий на github.com заранее)
git remote add origin https://github.com/<ваш-аккаунт>/alef-studio.git
git branch -M main
git push -u origin main
```

Или через VS Code: нажмите иконку **Source Control** (Ctrl+Shift+G) → **Publish to GitHub**.

### 2. Импортировать в Vercel

1. Откройте [vercel.com](https://vercel.com) → **Add New → Project**.
2. Выберите репозиторий `alef-studio`.
3. Framework Preset: **Next.js** (определяется автоматически).
4. В разделе **Environment Variables** добавьте все переменные из `.env.example`:

| Переменная | Значение |
|---|---|
| `DATABASE_URL` | Строка Supabase transaction pooler |
| `DIRECT_URL` | Строка Supabase direct connection |
| `NEXTAUTH_SECRET` | Случайная строка (openssl rand -base64 32) |
| `NEXTAUTH_URL` | https://ваш-домен.vercel.app |
| `INITIAL_TEACHER_EMAIL` | Email преподавателя |
| `INITIAL_TEACHER_PASSWORD` | Пароль (сменить после первого входа) |
| `OPENAI_API_KEY` | Ключ OpenAI (для Stage 7 — ИИ-функции) |
| `GOOGLE_CLIENT_ID` | OAuth клиент (для Google Drive) |
| `GOOGLE_CLIENT_SECRET` | OAuth секрет |

5. Нажмите **Deploy**.

### 3. Применить миграции после первого деплоя

```bash
# Локально, используя DIRECT_URL от Supabase
npm run db:deploy
npm run db:seed
```

> Команда `build` в Vercel запускает `prisma generate && next build` —
> клиент Prisma всегда актуален без дополнительных настроек.

---

## Переменные окружения

Полный список с описанием — в [`.env.example`](.env.example).

Для продакшн никогда не используйте значения из `.env.example` напрямую:
- Сгенерируйте `NEXTAUTH_SECRET`: `openssl rand -base64 32`
- Смените `INITIAL_TEACHER_PASSWORD` сразу после первого входа
- Не коммитьте `.env.local` (он уже в `.gitignore`)

---

## Структура проекта

```
alef-studio/
├── prisma/
│   ├── schema.prisma     — схема БД
│   └── seed.ts           — начальные данные
├── prisma7.config.ts     — конфиг Prisma 7 с адаптером pg
├── src/
│   ├── app/
│   │   ├── (auth)/       — страницы входа/выхода
│   │   ├── (teacher)/    — кабинет преподавателя
│   │   ├── (student)/    — кабинет ученика
│   │   └── api/          — API routes
│   ├── auth/             — NextAuth конфигурация
│   ├── components/
│   │   ├── ui/           — базовые UI компоненты
│   │   ├── lesson/       — редактор уроков (TipTap)
│   │   ├── exercise/     — упражнения (14 типов)
│   │   ├── diagnostic/   — диагностика уровня
│   │   └── student/      — компоненты ученика
│   ├── server/
│   │   ├── actions/      — Server Actions
│   │   └── db/           — Prisma client singleton
│   ├── lib/
│   │   ├── utils.ts      — утилиты (cn, getLevelLabel, ...)
│   │   └── i18n/         — переводы ru / he
│   └── types/
│       └── exercise.ts   — типы упражнений
├── .env.example          — шаблон переменных окружения
├── .gitattributes        — нормализация CRLF → LF
└── PROJECT_STATUS.md     — статус разработки
```

---

## Уровни иврита

`ZERO → ALEF → ALEF_PLUS → BET → GIMEL → DALET → HE → YAEL`

## Диагностика

- 10 вопросов на каждый уровень
- Порог перехода: 5/10 правильных
- При ≤ 4/10 диагностика останавливается

---

Разработано с [Claude Code](https://claude.ai/claude-code).
