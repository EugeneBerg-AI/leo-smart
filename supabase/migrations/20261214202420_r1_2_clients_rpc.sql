-- R1.2 · Клієнтки й звернення: RPC-функції для застосунку.
--
-- Навіщо функції, а не запити з коду:
--   * пошук «ім'я АБО телефон АБО посилання» зачіпає дві таблиці (clients + client_channels)
--     і ще бере останнє звернення — у SQL це один зрозумілий запит;
--   * створення клієнтки + її каналів + першого звернення має бути атомарним
--     (або все, або нічого) — функція PostgreSQL виконується в одній транзакції.
--
-- Безпека:
--   * усі функції SECURITY INVOKER — виконуються з правами того, хто викликає,
--     тому RLS і GRANT-и з R1.0 діють як для звичайних запитів (anon нічого не побачить);
--   * EXECUTE — лише authenticated і service_role; anon і public — ні;
--   * search_path = '' — усі імена повністю кваліфіковані (захист від підміни об'єктів).
--
-- Нормалізацію телефону (E.164) і посилань робить застосунок (libphonenumber-js),
-- база лише перевіряє формат (CHECK з R1.0) і порівнює вже нормалізовані значення.

-- ============================================================================
-- 1. Пошук і список клієнток
-- ============================================================================
-- Повертає клієнток разом з їхнім ОСТАННІМ зверненням (рішення 14.12: фільтри
-- за статусом і джерелом застосовуються саме до останнього звернення).
--
-- p_query:
--   * шукає підрядок (без урахування регістру) у «ім'я прізвище» і «прізвище ім'я»,
--     а також у контактах (value_normalized і value_display);
--   * якщо в запиті ≥ 3 цифр — додатково шукає ці цифри в телефонах
--     («600 123» знайде +48600123456);
--   * символи % і _ екрануються — шукаються буквально.
-- p_status / p_source: NULL = без фільтра. Клієнтка без звернень потрапляє у
--   результат лише тоді, коли обидва фільтри порожні.
-- Сортування: остання активність, нові зверху. Ліміт за замовчуванням 50
--   (сотні клієнток — повний перебір таблиці тут дешевший за індекси пошуку).

create function public.search_clients(
  p_query  text                  default null,
  p_status public.inquiry_status default null,
  p_source public.inquiry_source default null,
  p_limit  integer               default 50
)
returns table (
  id                    uuid,
  first_name            text,
  last_name             text,
  preferred_language    public.lang,
  possible_duplicate_of uuid,
  last_activity_at      timestamptz,
  primary_phone         text,                    -- основний телефон (як показувати), якщо є
  inquiry_id            uuid,                    -- останнє звернення (NULL — звернень немає)
  inquiry_status        public.inquiry_status,
  inquiry_source        public.inquiry_source,
  inquiry_created_at    timestamptz,
  next_action_at        timestamptz,
  next_action_note      text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select
      nullif(btrim(p_query), '')                                         as raw,
      -- екранування для LIKE: \ → \\, % → \%, _ → \_
      '%' || replace(replace(replace(lower(btrim(p_query)), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern,
      regexp_replace(coalesce(p_query, ''), '\D', '', 'g')                as digits
  )
  select
    c.id, c.first_name, c.last_name, c.preferred_language, c.possible_duplicate_of, c.last_activity_at,
    ph.value_display,
    li.id, li.status, li.source, li.created_at, li.next_action_at, li.next_action_note
  from public.clients c
  cross join q
  left join lateral (
    select i.id, i.status, i.source, i.created_at, i.next_action_at, i.next_action_note
      from public.inquiries i
     where i.client_id = c.id
     order by i.created_at desc, i.id desc
     limit 1
  ) li on true
  left join lateral (
    select ch.value_display
      from public.client_channels ch
     where ch.client_id = c.id and ch.channel_type = 'phone'
     order by ch.is_primary desc, ch.created_at
     limit 1
  ) ph on true
  where
    (q.raw is null
      or lower(c.first_name || ' ' || coalesce(c.last_name, '')) like q.pattern
      or lower(coalesce(c.last_name, '') || ' ' || c.first_name) like q.pattern
      or exists (
        select 1
          from public.client_channels ch
         where ch.client_id = c.id
           and (   lower(ch.value_normalized) like q.pattern
                or lower(ch.value_display)    like q.pattern
                or (length(q.digits) >= 3
                    and ch.channel_type = 'phone'
                    and ch.value_normalized like '%' || q.digits || '%'))
      ))
    and (p_status is null or li.status = p_status)
    and (p_source is null or li.source = p_source)
  order by c.last_activity_at desc, c.id
  limit greatest(1, least(coalesce(p_limit, 50), 200));
$$;

comment on function public.search_clients(text, public.inquiry_status, public.inquiry_source, integer) is
  'Список і пошук клієнток (ім''я, телефон, посилання) з останнім зверненням; фільтри — за статусом і джерелом останнього звернення.';

-- ============================================================================
-- 2. Можливі дублікати
-- ============================================================================
-- Точний збіг уже нормалізованого телефону або посилання на профіль (розд. 3.3):
-- лише ТОГО САМОГО типу; ім'я не порівнюється ніколи. Нічого не зливає й не змінює —
-- застосунок лише показує попередження «Схожа клієнтка вже є».
-- p_exclude_client — при редагуванні, щоб клієнтка не знаходила саму себе.

create function public.find_possible_duplicates(
  p_phones         text[] default '{}',   -- телефони в E.164
  p_urls           text[] default '{}',   -- нормалізовані посилання Instagram / Facebook
  p_exclude_client uuid   default null
)
returns table (
  client_id     uuid,
  first_name    text,
  last_name     text,
  channel_type  public.channel_type,      -- що збіглося
  value_display text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.id, c.first_name, c.last_name, ch.channel_type, ch.value_display
    from public.client_channels ch
    join public.clients c on c.id = ch.client_id
   where (p_exclude_client is null or c.id <> p_exclude_client)
     and (   (ch.channel_type = 'phone'
              and ch.value_normalized = any (coalesce(p_phones, '{}')))
          or (ch.channel_type in ('instagram_profile_url', 'facebook_profile_url')
              and ch.value_normalized = any (coalesce(p_urls, '{}'))))
   order by c.last_activity_at desc
   limit 10;
$$;

comment on function public.find_possible_duplicates(text[], text[], uuid) is
  'Попередження про дублікат: клієнтки з тим самим телефоном (E.164) або посиланням на профіль. Без злиття (злиття — R4).';

-- ============================================================================
-- 3. Канали клієнтки: синхронізація зі списку з форми (внутрішня функція)
-- ============================================================================
-- Форма надсилає ПОВНИЙ список ручних контактів клієнтки:
--   [{"channel_type":"phone","value_normalized":"+48600123456","value_display":"+48 600 123 456"}, …]
-- Функція:
--   * видаляє ручні контакти, яких у списку вже немає;
--   * додає нові / оновлює value_display наявних (created_at і last_seen_at зберігаються);
--   * «основний» контакт кожного типу — перший у списку цього типу.
-- Контакти з Meta API (instagram_scoped_id, messenger_psid) форма не надсилає
-- і функція їх не чіпає; спроба передати такий тип — помилка.
-- Лежить у схемі private (не видна через Data API) — викликається лише з функцій нижче.

-- 3a. Розбір JSON-масиву з форми в рядки (порядок зберігається в ord; дублікати прибрано).
create function private.channels_input(p_channels jsonb)
returns table (channel_type public.channel_type, value_normalized text, value_display text, ord bigint)
language sql
immutable
set search_path = ''
as $$
  select distinct on (t.channel_type, t.value_normalized) t.*
    from (
      select (e.item ->> 'channel_type')::public.channel_type as channel_type,
             btrim(e.item ->> 'value_normalized')             as value_normalized,
             btrim(e.item ->> 'value_display')                as value_display,
             e.ord
        from jsonb_array_elements(coalesce(p_channels, '[]'::jsonb)) with ordinality as e(item, ord)
    ) t
   order by t.channel_type, t.value_normalized, t.ord;
$$;

-- 3b. Синхронізація.
create function private.sync_client_channels(p_client_id uuid, p_channels jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if jsonb_typeof(coalesce(p_channels, '[]'::jsonb)) <> 'array' then
    raise exception 'channels must be a JSON array' using errcode = '22023';
  end if;

  if exists (select 1 from private.channels_input(p_channels) i
              where i.channel_type not in ('phone', 'email', 'instagram_profile_url', 'facebook_profile_url')) then
    raise exception 'only manual channel types are allowed' using errcode = '22023';
  end if;

  -- 1) прибрати ручні контакти, яких немає у формі
  delete from public.client_channels ch
   where ch.client_id = p_client_id
     and ch.channel_type in ('phone', 'email', 'instagram_profile_url', 'facebook_profile_url')
     and not exists (select 1 from private.channels_input(p_channels) i
                      where i.channel_type = ch.channel_type
                        and i.value_normalized = ch.value_normalized);

  -- 2) додати нові / оновити вигляд наявних
  insert into public.client_channels (client_id, channel_type, value_normalized, value_display, source)
  select p_client_id, i.channel_type, i.value_normalized, i.value_display, 'manual'
    from private.channels_input(p_channels) i
  on conflict (client_id, channel_type, value_normalized)
  do update set value_display = excluded.value_display;

  -- 3) «основний» — двома кроками: індекс «один основний на тип» перевіряється
  --    після кожного рядка, тому спершу всі знімаємо, потім ставимо потрібні.
  update public.client_channels
     set is_primary = false
   where client_id = p_client_id
     and is_primary
     and channel_type in ('phone', 'email', 'instagram_profile_url', 'facebook_profile_url');

  update public.client_channels ch
     set is_primary = true
    from (select distinct on (i.channel_type) i.channel_type, i.value_normalized
            from private.channels_input(p_channels) i
           order by i.channel_type, i.ord) first_of_type
   where ch.client_id = p_client_id
     and ch.channel_type = first_of_type.channel_type
     and ch.value_normalized = first_of_type.value_normalized;
end;
$$;

comment on function private.sync_client_channels(uuid, jsonb) is
  'Синхронізує ручні контакти клієнтки зі списком з форми (видалити зайві, додати нові, позначити основні). API-ID не чіпає.';

-- ============================================================================
-- 4. Створення клієнтки (+ контакти + перше звернення) — одна транзакція
-- ============================================================================
-- Звернення створюється, якщо передано p_inquiry_source (джерело обов'язкове).
-- created_by заповнюється автоматично (default auth.uid()).
-- Повертає id нової клієнтки.

create function public.create_client(
  p_first_name         text,
  p_last_name          text                   default null,
  p_preferred_language public.lang            default null,
  p_note               text                   default null,
  p_channels           jsonb                  default '[]',
  p_inquiry_source     public.inquiry_source  default null,
  p_inquiry_status     public.inquiry_status  default 'new',
  p_service_id         uuid                   default null,
  p_message            text                   default null,
  p_next_action_at     timestamptz            default null,
  p_next_action_note   text                   default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_client_id uuid;
begin
  insert into public.clients (first_name, last_name, preferred_language, note)
  values (btrim(p_first_name), nullif(btrim(p_last_name), ''), p_preferred_language, nullif(btrim(p_note), ''))
  returning id into v_client_id;

  perform private.sync_client_channels(v_client_id, p_channels);

  if p_inquiry_source is not null then
    insert into public.inquiries
      (client_id, source, status, service_id, message, next_action_at, next_action_note)
    values
      (v_client_id, p_inquiry_source, coalesce(p_inquiry_status, 'new'), p_service_id,
       nullif(btrim(p_message), ''), p_next_action_at, nullif(btrim(p_next_action_note), ''));
  end if;

  return v_client_id;
end;
$$;

comment on function public.create_client(text, text, public.lang, text, jsonb, public.inquiry_source, public.inquiry_status, uuid, text, timestamptz, text) is
  'Нова клієнтка + ручні контакти + (необов''язково) перше звернення — атомарно.';

-- ============================================================================
-- 5. Редагування клієнтки й контактів — одна транзакція
-- ============================================================================
-- Оновлює поля, які редагує людина, і синхронізує ручні контакти.
-- Якщо клієнтку не знайдено (або RLS її не показує) — помилка P0002.

create function public.update_client(
  p_client_id          uuid,
  p_first_name         text,
  p_last_name          text        default null,
  p_preferred_language public.lang default null,
  p_note               text        default null,
  p_channels           jsonb       default '[]'
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.clients
     set first_name         = btrim(p_first_name),
         last_name          = nullif(btrim(p_last_name), ''),
         preferred_language = p_preferred_language,
         note               = nullif(btrim(p_note), '')
   where id = p_client_id;

  if not found then
    raise exception 'client not found' using errcode = 'P0002';
  end if;

  perform private.sync_client_channels(p_client_id, p_channels);
end;
$$;

comment on function public.update_client(uuid, text, text, public.lang, text, jsonb) is
  'Редагування клієнтки й синхронізація її ручних контактів — атомарно.';

-- ============================================================================
-- 6. Права
-- ============================================================================
-- За замовчуванням PostgreSQL дає EXECUTE усім (public) — забираємо й видаємо явно.

revoke execute on function public.search_clients(text, public.inquiry_status, public.inquiry_source, integer) from public, anon;
revoke execute on function public.find_possible_duplicates(text[], text[], uuid)                          from public, anon;
revoke execute on function private.channels_input(jsonb)                                                  from public, anon;
revoke execute on function private.sync_client_channels(uuid, jsonb)                                       from public, anon;
revoke execute on function public.create_client(text, text, public.lang, text, jsonb, public.inquiry_source, public.inquiry_status, uuid, text, timestamptz, text) from public, anon;
revoke execute on function public.update_client(uuid, text, text, public.lang, text, jsonb)                from public, anon;

grant execute on function public.search_clients(text, public.inquiry_status, public.inquiry_source, integer) to authenticated, service_role;
grant execute on function public.find_possible_duplicates(text[], text[], uuid)                          to authenticated, service_role;
grant execute on function private.channels_input(jsonb)                                                  to authenticated, service_role;
grant execute on function private.sync_client_channels(uuid, jsonb)                                       to authenticated, service_role;
grant execute on function public.create_client(text, text, public.lang, text, jsonb, public.inquiry_source, public.inquiry_status, uuid, text, timestamptz, text) to authenticated, service_role;
grant execute on function public.update_client(uuid, text, text, public.lang, text, jsonb)                to authenticated, service_role;
