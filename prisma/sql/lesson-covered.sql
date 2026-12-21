-- «Прошли на уроке» (21.12.2026): одно новое поле, существующие данные не меняются.
-- Повторный запуск безопасен. Схему указывать явно: staging (тест) или public (основной сайт).
alter table "LessonAssignment" add column if not exists "coveredAt" timestamp(3);
