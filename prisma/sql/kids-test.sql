-- Детский тест уровня (27.12.2026): две новые таблицы, существующие не меняются.
-- Повторный запуск безопасен. Схему указывать явно: staging (тест) или public (основной сайт).
create table if not exists "KidsTestQuestion" (
  "id" text not null primary key,
  "ageGroup" text not null,
  "step" integer not null,
  "part" text not null,
  "kind" text not null,
  "picture" text,
  "textRu" text not null,
  "textHe" text,
  "say" text,
  "passage" text,
  "options" jsonb,
  "correctAnswer" text not null,
  "audioUrl" text,
  "position" integer not null default 0,
  "approvedAt" timestamp(3),
  "createdAt" timestamp(3) not null default current_timestamp,
  "updatedAt" timestamp(3) not null
);
create index if not exists "KidsTestQuestion_ageGroup_step_idx" on "KidsTestQuestion"("ageGroup", "step");

create table if not exists "KidsTestResult" (
  "id" text not null primary key,
  "studentId" text not null references "StudentProfile"("id") on delete cascade on update cascade,
  "ageGroup" text not null,
  "finalStep" integer not null,
  "steps" jsonb not null,
  "createdAt" timestamp(3) not null default current_timestamp
);
create index if not exists "KidsTestResult_studentId_idx" on "KidsTestResult"("studentId");

-- Как у остальных таблиц (harden-supabase.sql): RLS включён, публичным ролям Supabase доступа нет
alter table "KidsTestQuestion" enable row level security;
alter table "KidsTestResult" enable row level security;
revoke all on "KidsTestQuestion", "KidsTestResult" from anon, authenticated;
