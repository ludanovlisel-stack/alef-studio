# PROJECT_STATUS.md — Алеф · Студия иврита

Последнее обновление: 29 ноября 2026

## ✅ Реализовано

### Инфраструктура
- [x] Next.js 16 проект с TypeScript, App Router
- [x] Tailwind CSS v4 + кастомные CSS переменные (дизайн-токены)
- [x] Prisma 7 + полная схема БД (30+ моделей)
- [x] NextAuth v5 — авторизация с JWT
- [x] Роли: TEACHER / STUDENT
- [x] Middleware для защиты маршрутов
- [x] Системные компоненты: Button, Card, Input, Label, Badge
- [x] Боковая навигация (Sidebar) для обоих кабинетов
- [x] Seed скрипт с начальными данными
- [x] Переводы: ru / he (базовые)
- [x] Утилиты: форматирование дат, уровни, slug

### Страницы
- [x] Публичная главная страница (с курсами, преимуществами, формой заявок)
- [x] Страница входа `/login`
- [x] API: форма заявки `/api/inquiry`
- [x] Кабинет преподавателя: главная панель `/teacher`
- [x] Кабинет преподавателя: список учеников `/teacher/students`
- [x] Кабинет преподавателя: форма добавления ученика `/teacher/students/new`
- [x] Кабинет ученика: главная панель `/student`

### Server Actions
- [x] `createStudent` — создание ученика с аккаунтом
- [x] `updateStudentLevel` — изменение уровня
- [x] `archiveStudent` — архивирование

### Схема БД (Prisma)
- [x] User, Account, Session, VerificationToken
- [x] TeacherProfile, StudentProfile
- [x] DiagnosticSession, DiagnosticAttempt, DiagnosticQuestion, DiagnosticAnswer
- [x] Course, Enrollment, StudyProgram
- [x] Lesson, LessonVersion, LessonBlock, LessonCoursePosition
- [x] LessonAssignment, LessonAttempt
- [x] Exercise, ExerciseAttempt
- [x] Material, MaterialAssignment
- [x] DriveConnection, DriveSync
- [x] Flashcard, FlashcardProgress
- [x] HomeworkAssignment, HomeworkSubmission
- [x] CalendarEvent
- [x] Note
- [x] ProgressRecord
- [x] AiRecommendation
- [x] Inquiry
- [x] SiteSettings
- [x] AuditLog

---

## 🔄 В разработке / Следующие шаги

### Этап 3 — Уроки и редактор (ГОТОВО)
- [x] Список уроков `/teacher/lessons`
- [x] Создание урока `/teacher/lessons/new`
- [x] Редактор единым полотном (TipTap) `/teacher/lessons/[id]`
- [x] Автосохранение уроков (debounce 2 сек)
- [x] Предпросмотр урока (readOnly, не затрагивает статистику) `/teacher/lessons/[id]/preview`
- [x] Публикация и архивирование уроков
- [ ] Версионирование уроков
- [ ] Объединение / разделение уроков
- [ ] Ручная сортировка (drag-and-drop)

### Этап 4 — Упражнения
- [ ] Движок упражнений (ExerciseEngine)
- [ ] 18 типов упражнений
- [ ] Автопроверка ответов
- [ ] Сохранение результатов

### Этап 5 — Диагностика (ЧАСТИЧНО)
- [x] Страница диагностики для ученика `/student/diagnostic`
- [x] Алгоритм 10 вопросов / порог 5/10 — переход между уровнями
- [x] Server Actions: startDiagnostic, getDiagnosticQuestion, submitDiagnosticAnswer
- [ ] Отчёт для преподавателя

### Этап 6 — Материалы
- [ ] Загрузка файлов
- [ ] Библиотека материалов
- [ ] Просмотр и поиск

### Этап 7 — ИИ
- [ ] Генерация уроков
- [ ] Создание упражнений
- [ ] ИИ-помощник (чат-панель)

### Этап 8 — Интеграции
- [ ] Google Drive OAuth
- [ ] Синхронизация файлов

### Этап 9 — Аналитика, заметки, календарь
- [ ] Полные страницы кабинетов
- [ ] Графики прогресса

### Этап 10 — Готовые курсы
- [ ] 24 урока с нуля
- [ ] Диагностические тесты для всех уровней

---

## ⚠️ Требует действия пользователя

1. **PostgreSQL** — нужна локальная или облачная БД. Прописать `DATABASE_URL` в `.env.local`
2. **Запуск setup**: `npm run setup` — создаст таблицы и первого преподавателя
3. **OpenAI API** — для ИИ-функций нужен ключ в `.env.local`
4. **Google OAuth** — для Drive нужны credentials в `.env.local`

---

## 📂 Структура файлов

```
alef-studio/
├── prisma/
│   ├── schema.prisma     ← полная схема БД
│   └── seed.ts           ← начальные данные
├── src/
│   ├── app/
│   │   ├── (auth)/login/ ← страница входа
│   │   ├── (teacher)/    ← кабинет преподавателя
│   │   ├── (student)/    ← кабинет ученика
│   │   ├── api/          ← API routes
│   │   ├── layout.tsx
│   │   ├── page.tsx      ← публичная главная
│   │   └── globals.css
│   ├── auth/             ← NextAuth config
│   ├── components/
│   │   ├── ui/           ← Button, Card, Input, Label, Badge
│   │   └── layout/       ← Sidebar
│   ├── lib/
│   │   ├── i18n/         ← ru.ts, he.ts, index.ts
│   │   └── utils.ts
│   ├── server/
│   │   ├── db/           ← Prisma singleton
│   │   └── actions/      ← Server Actions
│   ├── types/
│   └── middleware.ts
├── CLAUDE.md
├── PROJECT_STATUS.md
├── .env.example
└── .env.local            ← (не в git)
```
