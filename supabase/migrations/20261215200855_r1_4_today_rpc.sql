-- R1.4 · «Сьогодні»: дві функції читання для головного екрана.
--
-- Екран «Сьогодні» складається з трьох списків:
--   1. Записи на сьогодні — НОВОЇ функції не потрібно: calendar_appointments(сьогодні, 1) з R1.3.
--   2. today_inquiries()       — звернення, якими Ірині треба зайнятися сьогодні.
--   3. unmarked_appointments() — минулі записи без підсумку («позначте вчорашні візити»).
--
-- «Сьогодні» рахує база: (now() AT TIME ZONE 'Europe/Warsaw')::date — та сама межа доби,
-- що й у calendar_appointments / наступній дії R1.2. Часовий пояс бази не змінюємо (UTC).
--
-- Обидві функції лише читають: STABLE, SECURITY INVOKER (діють RLS і GRANT — без входу
-- нічого не видно), search_path = '', EXECUTE лише authenticated і service_role.
-- Нових таблиць і індексів немає: у студії одного майстра це сотні рядків, повний перегляд
-- inquiries / appointments коштує мілісекунди.

-- ============================================================================
-- 1. Звернення на сьогодні
-- ============================================================================
-- Звернення потрапляє в список, якщо виконується хоча б одна умова:
--   needs_reply    — статус 'new' (щойно надійшло) або 'awaiting_irina' («Чекає відповіді»):
--                    м'яч на боці Ірини, хоч би коли звернення надійшло;
--   action_due     — наступна дія (день, R1.2) припадає на сьогодні або вже минула.
--                    Статус тут не перевіряємо: «Втрачено» / «Закрито» наступну дію стирають
--                    (правило R1.2), тож у таких зверненнях next_action_at завжди NULL;
--                    «Записалась» дію лишає — якщо Ірина її поставила, вона хоче про неї згадати.
--   action_overdue — наступна дія вже прострочена (раніше за сьогодні) — інтерфейс підсвічує.
--
-- Порядок: спершу прострочені дії (найстаріші зверху), потім ті, що на сьогодні,
-- потім решта «нових / чекає відповіді» — від найдавнішого звернення (довше чекає — вище).
-- Поле message обрізане до 160 символів: на головному екрані — лише підказка, повністю — у картці.

create function public.today_inquiries()
returns table (
  id                uuid,
  client_id         uuid,
  first_name        text,
  last_name         text,
  status            public.inquiry_status,
  source            public.inquiry_source,
  service_pl        text,
  service_uk        text,
  service_ru        text,
  message_preview   text,
  created_at        timestamptz,
  next_action_date  date,
  next_action_note  text,
  needs_reply       boolean,
  action_due        boolean,
  action_overdue    boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with today as (
    select (now() at time zone 'Europe/Warsaw')::date as d
  ),
  base as (
    select i.*,
           (i.next_action_at at time zone 'Europe/Warsaw')::date as na_date,
           i.status in ('new', 'awaiting_irina')                 as needs_reply
      from public.inquiries i
  )
  select b.id, b.client_id, c.first_name, c.last_name,
         b.status, b.source,
         s.name_pl, s.name_uk, s.name_ru,
         left(b.message, 160),
         b.created_at,
         b.na_date,
         b.next_action_note,
         b.needs_reply,
         coalesce(b.na_date <= t.d, false) as action_due,
         coalesce(b.na_date <  t.d, false) as action_overdue
    from base b
    cross join today t
    join public.clients       c on c.id = b.client_id
    left join public.services s on s.id = b.service_id
   where b.needs_reply
      or b.na_date <= t.d
   order by (b.na_date < t.d) is true desc,   -- прострочені
            (b.na_date = t.d) is true desc,   -- на сьогодні
            case when b.na_date <= t.d then b.next_action_at end nulls last,  -- у межах групи — за днем дії
            b.created_at,                     -- далі — хто довше чекає
            b.id;                             -- стабільний порядок при однаковому часі
$$;

comment on function public.today_inquiries() is
  'Звернення на сьогодні: new / awaiting_irina або наступна дія на сьогодні чи прострочена (за Варшавою).';

-- ============================================================================
-- 2. Минулі записи без підсумку
-- ============================================================================
-- Запис зі статусом 'scheduled', що почався РАНІШЕ за сьогоднішній день (за Варшавою):
-- Ірина ще не позначила «Завершено» / «Не прийшла». Сьогоднішні записи сюди не потрапляють —
-- вони в списку «Записи сьогодні» (кнопки підсумку там — на екрані запису).
-- Свіжіші — першими (учорашні найважливіші), не більше p_limit (1–100, за замовчуванням 50).
-- Поля — як у calendar_appointments, щоб інтерфейс показував їх тим самим рядком.

create function public.unmarked_appointments(p_limit integer default 50)
returns table (
  id            uuid,
  client_id     uuid,
  first_name    text,
  last_name     text,
  service_id    uuid,
  service_pl    text,
  service_uk    text,
  service_ru    text,
  starts_at     timestamptz,
  ends_at       timestamptz,
  local_date    date,
  local_start   time,
  local_end     time,
  duration_min  integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.client_id, c.first_name, c.last_name,
         a.service_id, s.name_pl, s.name_uk, s.name_ru,
         a.starts_at, a.ends_at,
         (a.starts_at at time zone 'Europe/Warsaw')::date,
         (a.starts_at at time zone 'Europe/Warsaw')::time,
         (a.ends_at   at time zone 'Europe/Warsaw')::time,
         a.duration_min
    from public.appointments a
    join public.clients  c on c.id = a.client_id
    join public.services s on s.id = a.service_id
   where a.status = 'scheduled'
     and a.starts_at < ((now() at time zone 'Europe/Warsaw')::date::timestamp at time zone 'Europe/Warsaw')
   order by a.starts_at desc
   limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

comment on function public.unmarked_appointments(integer) is
  'Заплановані записи, що почалися до сьогоднішнього дня (за Варшавою) і ще без підсумку; свіжіші першими.';

-- ============================================================================
-- 3. Права
-- ============================================================================

revoke execute on function public.today_inquiries()               from public, anon;
revoke execute on function public.unmarked_appointments(integer)  from public, anon;

grant execute on function public.today_inquiries()                to authenticated, service_role;
grant execute on function public.unmarked_appointments(integer)   to authenticated, service_role;
