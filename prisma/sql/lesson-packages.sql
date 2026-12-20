-- Учёт пакетов уроков (20.12.2026): две новые таблицы, существующие не меняются.
-- Повторный запуск безопасен. Схему указывать явно: staging (тест) или public (основной сайт).
create table if not exists "LessonPackage" (
  "id" text not null primary key,
  "studentId" text not null references "StudentProfile"("id") on delete cascade on update cascade,
  "lessons" integer not null,
  "priceIls" integer,
  "paidAt" timestamp(3) not null,
  "expiresAt" timestamp(3),
  "note" text,
  "createdAt" timestamp(3) not null default current_timestamp,
  "updatedAt" timestamp(3) not null,
  "deletedAt" timestamp(3)
);
create index if not exists "LessonPackage_studentId_idx" on "LessonPackage"("studentId");

create table if not exists "LessonPackageAdjustment" (
  "id" text not null primary key,
  "packageId" text not null references "LessonPackage"("id") on delete cascade on update cascade,
  "delta" integer not null,
  "reason" text,
  "createdAt" timestamp(3) not null default current_timestamp
);
create index if not exists "LessonPackageAdjustment_packageId_idx" on "LessonPackageAdjustment"("packageId");

-- Как у остальных таблиц (harden-supabase.sql): RLS включён, публичным ролям Supabase доступа нет
alter table "LessonPackage" enable row level security;
alter table "LessonPackageAdjustment" enable row level security;
revoke all on "LessonPackage", "LessonPackageAdjustment" from anon, authenticated;
