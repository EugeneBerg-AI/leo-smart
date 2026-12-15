-- Видалення ДЕМО-даних R1 (supabase/seed/demo-r1.sql).
--
-- Видаляє клієнток, у яких нотатка починається з «[ДЕМО]» АБО є демо-телефон +48 500 000 101…110
-- (друга умова — на випадок, якщо нотатку змінили під час тестування).
-- Звернення, контакти, записи, історія змін і згоди видаляються каскадом (on delete cascade).
--
-- Перевірка перед видаленням (лише читання) — скільки демо-клієнток зараз у базі:
--   npx supabase db query --remote --read-only "select count(*) from public.clients where note like '[ДЕМО]%'"
--
-- Видалення (лише з «так» Євгена, незворотно):
--   npx supabase db query --remote --yes -f supabase/seed/demo-r1-cleanup.sql

with demo as (
  select c.id
    from public.clients c
   where c.note like '[ДЕМО]%'
      or exists (select 1 from public.client_channels ch
                  where ch.client_id = c.id
                    and ch.channel_type = 'phone'
                    and ch.value_normalized between '+48500000101' and '+48500000110')
),
deleted as (
  delete from public.clients where id in (select id from demo) returning id
)
select count(*) as deleted_clients from deleted;
