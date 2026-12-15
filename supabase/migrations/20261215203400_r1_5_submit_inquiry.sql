-- R1.5 · Публічна форма заявки: submit_inquiry + строки зберігання (специфікація v1.3.1, розд. 3.3, 7.4).
--
-- Хто викликає:
--   * public.submit_inquiry — ЛИШЕ сервер Next.js (маршрут форми) із secret key = роль service_role.
--     anon і authenticated права EXECUTE не мають: браузер напряму в базу не пише,
--     усі перевірки (Turnstile, rate limit, пастка для ботів) — у серверному маршруті до виклику.
--   * private.purge_expired_inquiries — лише власник бази (postgres): pg_cron (R1.5b) або вручну
--     через `supabase db query`. Схема private не входить у Data API.
--
-- Нормалізацію телефону (E.164) і посилання на Instagram робить застосунок (src/lib/contacts.ts),
-- база перевіряє формат (CHECK з R1.0) і порівнює вже нормалізовані значення.

-- ============================================================================
-- 1. Нормалізація імені для порівняння (лише для правила 4 розд. 3.3)
-- ============================================================================
-- «  Олена   Коваль » → «олена коваль». Без транслітерації й прибирання діакритики:
-- «Zoë» і «Zoe» — різні (краще зайвий «можливий дублікат», ніж хибна прив'язка).

create function private.normalize_name(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g'));
$$;
comment on function private.normalize_name(text) is
  'Ім''я для порівняння: обрізані пробіли, один пробіл між словами, нижній регістр.';

-- ============================================================================
-- 2. submit_inquiry — заявка з форми на сайті (атомарно, ідемпотентно)
-- ============================================================================
-- Що робить (в одній транзакції):
--   1. Блокує ключ ідемпотентності (advisory lock) — дві однакові відправки одночасно
--      виконуються по черзі, друга бачить результат першої.
--   2. Якщо звернення з цим ключем уже є — повертає його з is_new = false
--      (сервер тоді НЕ надсилає Telegram удруге).
--   3. Шукає клієнтку за правилом 4 розд. 3.3: той самий телефон І те саме нормалізоване ім'я
--      (форма має одне поле «Ім'я» — порівнюємо з first_name і з «first_name last_name»).
--      * збіг є → нове звернення до неї (кілька — береться остання за активністю);
--      * телефон збігся, ім'я ні → НОВА клієнтка з possible_duplicate_of = остання з тим телефоном
--        (Ірина вирішить сама; ім'я ніколи не є підставою для злиття);
--      * телефону немає → нова клієнтка.
--   4. Контакти: телефон (нової клієнтки) і Instagram (якщо вказано, без дублів) — source = web_form.
--   5. Звернення: source = website, intent = booking_request, status = new,
--      privacy_notice_version — обов'язково (CHECK inquiries_website_privacy_chk).
--   6. Маркетингова згода (необов'язкова галочка) → рядок у consents (якщо чинної ще немає).
--
-- Помилки: 22023 — неправильне значення (повідомлення = назва поля для сервера, без даних клієнтки).
-- Повертає: inquiry_id, client_id, is_new (false = повтор того самого ключа).

create function public.submit_inquiry(
  p_idempotency_key        uuid,
  p_first_name             text,
  p_phone                  text,                     -- E.164, нормалізує сервер
  p_language               public.lang,              -- мова сторінки форми
  p_privacy_notice_version text,                     -- версія інформації про обробку, яку бачила клієнтка
  p_service_id             uuid    default null,     -- послуга зі списку (може бути не обрана)
  p_preferred_time_note    text    default null,     -- «будні після 17:00»
  p_message                text    default null,     -- коментар
  p_instagram_url          text    default null,     -- https://www.instagram.com/<нік>, нормалізує сервер
  p_marketing_consent      boolean default false,    -- окрема необов'язкова галочка
  p_consent_text_version   text    default null,     -- версія тексту згоди (обов'язково, якщо згода є)
  p_utm_source             text    default null,
  p_utm_medium             text    default null,
  p_utm_campaign           text    default null
)
returns table (inquiry_id uuid, client_id uuid, is_new boolean)
language plpgsql
security invoker
set search_path = ''
as $$
-- вихідні колонки inquiry_id / client_id збігаються з колонками таблиць:
-- у SQL-запитах функції ім'я означає колонку таблиці (змінні — з префіксом v_/p_)
#variable_conflict use_column
declare
  v_name        text := regexp_replace(btrim(coalesce(p_first_name, '')), '\s+', ' ', 'g');
  v_name_norm   text := private.normalize_name(p_first_name);
  v_client_id   uuid;
  v_dup_of      uuid;
  v_inquiry_id  uuid;
  v_is_new_client boolean := false;
begin
  -- ---------- перевірки вхідних даних ----------
  if p_idempotency_key is null then
    raise exception 'idempotency_key' using errcode = '22023';
  end if;
  if length(v_name) not between 1 and 100 then
    raise exception 'first_name' using errcode = '22023';
  end if;
  if p_phone is null or p_phone !~ '^\+[1-9][0-9]{6,14}$' then
    raise exception 'phone' using errcode = '22023';
  end if;
  if p_language is null then
    raise exception 'language' using errcode = '22023';
  end if;
  if nullif(btrim(p_privacy_notice_version), '') is null then
    raise exception 'privacy_notice_version' using errcode = '22023';
  end if;
  if p_marketing_consent and nullif(btrim(p_consent_text_version), '') is null then
    raise exception 'consent_text_version' using errcode = '22023';
  end if;
  if p_instagram_url is not null
     and p_instagram_url !~ '^https://www\.instagram\.com/[A-Za-z0-9._]{1,30}$' then
    raise exception 'instagram_url' using errcode = '22023';
  end if;
  if p_service_id is not null
     and not exists (select 1 from public.services s where s.id = p_service_id and s.active) then
    raise exception 'service_id' using errcode = '22023';
  end if;

  -- ---------- ідемпотентність ----------
  perform pg_advisory_xact_lock(hashtextextended('submit_inquiry:' || p_idempotency_key::text, 0));

  select i.id, i.client_id into v_inquiry_id, v_client_id
    from public.inquiries i
   where i.idempotency_key = p_idempotency_key;

  if found then
    return query select v_inquiry_id, v_client_id, false;
    return;
  end if;

  -- ---------- пошук клієнтки (правило 4 розд. 3.3) ----------
  select c.id into v_client_id
    from public.clients c
    join public.client_channels ch on ch.client_id = c.id
   where ch.channel_type = 'phone'
     and ch.value_normalized = p_phone
     and v_name_norm in (private.normalize_name(c.first_name),
                         private.normalize_name(c.first_name || ' ' || coalesce(c.last_name, '')))
   order by c.last_activity_at desc
   limit 1;

  if v_client_id is null then
    -- телефон відомий, але ім'я інше → «можливий дублікат» найсвіжішої клієнтки з цим телефоном
    select c.id into v_dup_of
      from public.clients c
      join public.client_channels ch on ch.client_id = c.id
     where ch.channel_type = 'phone'
       and ch.value_normalized = p_phone
     order by c.last_activity_at desc
     limit 1;

    insert into public.clients (first_name, preferred_language, possible_duplicate_of)
    values (v_name, p_language, v_dup_of)
    returning id into v_client_id;
    v_is_new_client := true;

    insert into public.client_channels
      (client_id, channel_type, value_normalized, value_display, source, is_primary)
    values
      (v_client_id, 'phone', p_phone, p_phone, 'web_form', true);
  else
    -- відома клієнтка: мову заповнюємо, лише якщо її ще немає
    update public.clients c
       set preferred_language = p_language
     where c.id = v_client_id
       and c.preferred_language is null;
  end if;

  -- Instagram — додати, якщо в цієї клієнтки такого ще немає
  if p_instagram_url is not null then
    insert into public.client_channels
      (client_id, channel_type, value_normalized, value_display, source, is_primary)
    values
      (v_client_id, 'instagram_profile_url', p_instagram_url, p_instagram_url, 'web_form',
       not exists (select 1 from public.client_channels x
                    where x.client_id = v_client_id
                      and x.channel_type = 'instagram_profile_url'
                      and x.is_primary))
    on conflict on constraint client_channels_client_value_uq do nothing;
  end if;

  -- ---------- звернення ----------
  insert into public.inquiries
    (client_id, source, service_id, message, preferred_time_note, intent, urgency, status,
     utm_source, utm_medium, utm_campaign, privacy_notice_version, idempotency_key)
  values
    (v_client_id, 'website', p_service_id,
     nullif(btrim(p_message), ''), nullif(btrim(p_preferred_time_note), ''),
     'booking_request', 'normal', 'new',
     nullif(btrim(p_utm_source), ''), nullif(btrim(p_utm_medium), ''), nullif(btrim(p_utm_campaign), ''),
     btrim(p_privacy_notice_version), p_idempotency_key)
  returning id into v_inquiry_id;

  -- ---------- маркетингова згода (лише якщо галочку поставлено) ----------
  if p_marketing_consent then
    insert into public.consents
      (client_id, purpose, status, channel, text_version, evidence_inquiry_id)
    values
      (v_client_id, 'marketing', 'granted', 'web_form', btrim(p_consent_text_version), v_inquiry_id)
    on conflict (client_id, purpose) where status = 'granted' do nothing;
  end if;

  return query select v_inquiry_id, v_client_id, true;
end;
$$;

comment on function public.submit_inquiry(uuid, text, text, public.lang, text, uuid, text, text, text, boolean, text, text, text, text) is
  'Заявка з форми на сайті: клієнтка (правило 4 розд. 3.3) + звернення website + необов''язкова маркетингова згода. Ідемпотентно за p_idempotency_key. Лише service_role (серверний маршрут).';

-- ============================================================================
-- 3. Строки зберігання (розд. 7.4): звернення без запису — 24 місяці від останньої активності
-- ============================================================================
-- Що видаляє (за замовчуванням p_months = 24):
--   1. Звернення, що не змінювались довше за строк і на які не посилається жоден запис
--      (appointments.inquiry_id). Звернення, з якого був запис, лишається разом із записом.
--   2. Клієнток без активності довше за строк, у яких після кроку 1 не лишилось
--      ні звернень, ні записів, ні ЧИННОЇ згоди (consents status = granted).
--      Клієнтки з візитами сюди не потрапляють — для них «щорічний перегляд» (⚖️, розд. 7.4).
--      Каскадом зникають їхні контакти й відкликані згоди.
-- p_dry_run = true — лише порахувати, нічого не видаляти.
-- Повертає лише кількості (без персональних даних) — безпечно для логів і Telegram.

create function private.purge_expired_inquiries(
  p_months  integer default 24,
  p_dry_run boolean default false
)
returns table (inquiries_deleted integer, clients_deleted integer)
language plpgsql
set search_path = ''
as $$
declare
  v_cutoff  timestamptz;
  v_inq     integer;
  v_cli     integer;
begin
  if p_months is null or p_months < 1 then
    raise exception 'p_months' using errcode = '22023';
  end if;
  v_cutoff := now() - make_interval(months => p_months);

  -- 1. звернення без запису
  create temp table if not exists _purge_inquiries (id uuid primary key) on commit drop;
  truncate _purge_inquiries;
  insert into _purge_inquiries
  select i.id
    from public.inquiries i
   where i.updated_at < v_cutoff
     and not exists (select 1 from public.appointments a where a.inquiry_id = i.id);
  get diagnostics v_inq = row_count;

  -- 2. клієнтки, у яких нічого не лишається
  create temp table if not exists _purge_clients (id uuid primary key) on commit drop;
  truncate _purge_clients;
  insert into _purge_clients
  select c.id
    from public.clients c
   where c.last_activity_at < v_cutoff
     and not exists (select 1 from public.appointments a where a.client_id = c.id)
     and not exists (select 1 from public.inquiries i
                      where i.client_id = c.id
                        and i.id not in (select p.id from _purge_inquiries p))
     and not exists (select 1 from public.consents s
                      where s.client_id = c.id and s.status = 'granted');
  get diagnostics v_cli = row_count;

  if not p_dry_run then
    delete from public.inquiries i using _purge_inquiries p where i.id = p.id;
    delete from public.clients   c using _purge_clients   p where c.id = p.id;
  end if;

  return query select v_inq, v_cli;
end;
$$;

comment on function private.purge_expired_inquiries(integer, boolean) is
  'Розд. 7.4: видаляє звернення без запису й «порожніх» клієнток без активності p_months місяців (24). p_dry_run — лише порахувати. Запуск — pg_cron щомісяця (R1.5b) або вручну.';

-- ============================================================================
-- 4. Права
-- ============================================================================
revoke execute on function private.normalize_name(text) from public, anon, authenticated;
revoke execute on function public.submit_inquiry(uuid, text, text, public.lang, text, uuid, text, text, text, boolean, text, text, text, text)
  from public, anon, authenticated;
revoke execute on function private.purge_expired_inquiries(integer, boolean) from public, anon, authenticated, service_role;

grant execute on function private.normalize_name(text) to service_role;
grant execute on function public.submit_inquiry(uuid, text, text, public.lang, text, uuid, text, text, text, boolean, text, text, text, text)
  to service_role;
