-- Защита базы на уровне Supabase (можно запускать повторно).
-- Сайт подключается ролью postgres — владельцем таблиц, поэтому RLS его не ограничивает.
-- Публичные роли Supabase (anon, authenticated) сайтом не используются: у них отбираются все права.
-- Запускать после каждого `prisma db push`, потому что новые таблицы создаются без RLS:
--   npm run db:harden
do $$
declare
  s text;
  t record;
begin
  foreach s in array array['public', 'staging'] loop
    if exists (select 1 from pg_namespace where nspname = s) then
      for t in
        select c.relname
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = s and c.relkind in ('r', 'p') and not c.relrowsecurity
      loop
        execute format('alter table %I.%I enable row level security', s, t.relname);
      end loop;
      execute format('revoke all on all tables in schema %I from anon, authenticated', s);
      execute format('revoke all on all sequences in schema %I from anon, authenticated', s);
      execute format('revoke all on all functions in schema %I from anon, authenticated', s);
      execute format('alter default privileges for role postgres in schema %I revoke all on tables from anon, authenticated', s);
      execute format('alter default privileges for role postgres in schema %I revoke all on sequences from anon, authenticated', s);
      execute format('alter default privileges for role postgres in schema %I revoke all on functions from anon, authenticated', s);
    end if;
  end loop;
end $$;
