-- R1.0 · Схема CRM Lite Leo Smart: 8 таблиць (специфікація v1.3.1, розділи 3, 7.3).
--
-- Принципи:
--   * Час: усі моменти — timestamptz (зберігаються в UTC, показуються в Europe/Warsaw).
--     «Сьогодні», «день календаря» рахуються як (ts at time zone 'Europe/Warsaw')::date
--     у запитах/RPC. Часовий пояс бази НЕ змінюємо (стандарт Supabase — UTC).
--   * Доступ: лише двоє співробітників (profiles: owner — Ірина, admin — Євген).
--     anon (публічний ключ) — жодного доступу до таблиць. Публічна форма (R1.5)
--     писатиме через сервер (secret key) / окрему RPC-функцію.
--   * Авто-GRANT у проєкті вимкнено → усі права видаються явно в кінці файлу.
--   * Перетин записів перевіряє база (exclusion constraint), а не інтерфейс.
--   * Видалення: клієнтку можна видалити повністю (право на видалення, RODO) —
--     каскадом зникають її канали, звернення, записи, історія, згоди.
--     Записи й згоди окремо не видаляються (скасування / відкликання замість цього).

-- ============================================================================
-- 0. Службова схема для внутрішніх функцій (не видна через Data API)
-- ============================================================================

create schema private;
comment on schema private is
  'Leo Smart: внутрішні функції (RLS-хелпери, тригери). Не входить у Data API.';
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ============================================================================
-- 1. Перелічувані типи (enum)
-- ============================================================================

create type public.app_role as enum ('owner', 'admin');                -- owner = Ірина, admin = Євген
create type public.lang as enum ('pl', 'uk', 'ru', 'en');              -- мова спілкування з клієнткою

create type public.channel_type as enum (
  'phone',                  -- телефон, E.164
  'email',                  -- email, нижній регістр
  'instagram_profile_url',  -- ручне посилання на профіль Instagram (НЕ ідентифікатор API)
  'facebook_profile_url',   -- ручне посилання на профіль Facebook
  'instagram_scoped_id',    -- IGSID від Meta API (R4)
  'messenger_psid'          -- PSID від Meta API (R4)
);

create type public.record_source as enum (  -- звідки з'явився контакт
  'manual', 'web_form', 'chat', 'meta_webhook', 'import'
);

create type public.inquiry_source as enum (  -- джерело конкретного звернення
  'facebook_group',   -- місцеві групи у Facebook
  'facebook_page',    -- сторінка Ірини у Facebook (коментар, пост) — у baseline 94 %
  'messenger',
  'instagram',
  'website',          -- форма на сайті (R1.5), пізніше чат (R3)
  'phone',
  'referral',         -- рекомендація
  'other'
);

create type public.inquiry_intent as enum (
  'price_question', 'booking_request', 'reschedule', 'cancellation',
  'aftercare', 'complaint', 'old_pmu_assessment', 'other'
);

create type public.inquiry_urgency as enum ('normal', 'urgent', 'safety_or_complaint');

create type public.inquiry_status as enum (
  'new',              -- щойно надійшло
  'awaiting_client',  -- Ірина відповіла, чекаємо клієнтку
  'awaiting_irina',   -- потрібна дія Ірини
  'follow_up_due',    -- пора дописати (використовується з R2)
  'booked',           -- записалась
  'closed',           -- закрито без втрати (питання вирішено)
  'lost'              -- не записалась — потрібна причина
);

create type public.lost_reason as enum (  -- швидкі кнопки замість вільного тексту (висновок baseline)
  'price',         -- дорого
  'no_reply',      -- перестала відповідати
  'chose_other',   -- обрала іншого майстра
  'timing',        -- не підійшов час / пізніше
  'not_suitable',  -- процедура їй не підходить
  'other'
);

create type public.appointment_status as enum ('scheduled', 'completed', 'cancelled', 'no_show');
create type public.cancelled_by as enum ('client', 'studio');
create type public.change_type as enum ('created', 'rescheduled', 'status_changed');
create type public.actor_type as enum ('user', 'ai', 'integration', 'system');

create type public.consent_purpose as enum ('marketing', 'portfolio_photo', 'assessment_photo');
create type public.consent_status as enum ('granted', 'withdrawn');
create type public.consent_channel as enum ('web_form', 'chat', 'messenger', 'instagram', 'manual');

-- ============================================================================
-- 2. Таблиці
-- ============================================================================

-- 2.1 profiles — співробітники, які входять у застосунок (2 рядки).
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,  -- = користувач Supabase Auth
  display_name text not null check (length(btrim(display_name)) between 1 and 80),
  role         public.app_role not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on table public.profiles is
  'Співробітники з доступом до застосунку. owner — Ірина (рівно одна), admin — Євген. Рядки створюються вручну (R1.1).';
create unique index profiles_single_owner_uq on public.profiles (role) where role = 'owner';

-- 2.2 services — довідник послуг (прайс). Не видаляються — лише active = false.
create table public.services (
  id                   uuid primary key default gen_random_uuid(),
  name_pl              text not null check (length(btrim(name_pl)) between 1 and 120),
  name_uk              text not null check (length(btrim(name_uk)) between 1 and 120),
  name_ru              text not null check (length(btrim(name_ru)) between 1 and 120),
  price_pln            numeric(8,2) not null check (price_pln >= 0),           -- актуальна ціна в zł
  duration_min         integer not null check (duration_min between 5 and 720), -- стандартна тривалість
  correction_from_days integer check (correction_from_days > 0),               -- вікно корекції: від…
  correction_to_days   integer,                                               -- …до (днів після процедури)
  active               boolean not null default true,                         -- показувати у виборі
  sort_order           integer not null default 0,                            -- порядок у списку
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint services_correction_pair_chk
    check ((correction_from_days is null) = (correction_to_days is null)),
  constraint services_correction_order_chk
    check (correction_to_days >= correction_from_days)
);
comment on table public.services is
  'Послуги Leo Luxe: назви PL/UA/RU, ціна, тривалість, вікно корекції (напр. 30–60 днів). Не видаляються — active=false.';

-- 2.3 clients — клієнтки. Контакти — окремо в client_channels.
create table public.clients (
  id                    uuid primary key default gen_random_uuid(),
  first_name            text not null check (length(btrim(first_name)) between 1 and 100),
  last_name             text check (length(last_name) <= 100),
  preferred_language    public.lang,                              -- мова, якою писати клієнтці
  note                  text check (length(note) <= 4000),        -- нотатка Ірини (БЕЗ даних про здоров'я)
  possible_duplicate_of uuid references public.clients (id) on delete set null,
                        -- позначка «можливий дублікат» (форма/імпорт); знімає людина, злиття — R4
  last_activity_at      timestamptz not null default now(),       -- остання дія (звернення/запис) — для строків зберігання
  created_by            uuid default auth.uid() references public.profiles (id) on delete set null,
                        -- хто створив; NULL = публічна форма / система
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint clients_not_self_duplicate_chk check (possible_duplicate_of <> id)
);
comment on table public.clients is
  'Клієнтки. Ім''я ніколи не є підставою для автоматичного злиття (розд. 3.3). Дані про здоров''я не зберігаються.';
create index clients_last_activity_idx on public.clients (last_activity_at);
create index clients_possible_duplicate_idx on public.clients (possible_duplicate_of)
  where possible_duplicate_of is not null;

-- 2.4 client_channels — контакти й зовнішні ідентифікатори (розд. 3.3).
create table public.client_channels (
  id                  uuid primary key default gen_random_uuid(),
  client_id           uuid not null references public.clients (id) on delete cascade,
  channel_type        public.channel_type not null,
  value_normalized    text not null check (length(value_normalized) between 1 and 500),
                      -- для пошуку й унікальності: телефон E.164, email lower, URL без параметрів, ID як є
  value_display       text not null check (length(value_display) between 1 and 500),  -- як показувати Ірині
  business_account_id text check (length(business_account_id) <= 64),
                      -- ID сторінки FB / акаунта IG для PSID/IGSID; для інших типів NULL
  source              public.record_source not null default 'manual',
  is_primary          boolean not null default false,             -- основний контакт цього типу
  last_seen_at        timestamptz,                                -- коли клієнтка востаннє писала цим каналом (R4)
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  -- Правило 2: business_account_id обов'язковий для API-ID і заборонений для решти.
  constraint client_channels_business_account_chk
    check ((channel_type in ('instagram_scoped_id', 'messenger_psid')) = (business_account_id is not null)),
  -- Базова перевірка формату (повна нормалізація — у коді застосунку).
  constraint client_channels_phone_e164_chk
    check (channel_type <> 'phone' or value_normalized ~ '^\+[1-9][0-9]{6,14}$'),
  constraint client_channels_email_chk
    check (channel_type <> 'email' or (value_normalized = lower(value_normalized) and position('@' in value_normalized) > 1)),
  -- Правило 3: усередині однієї клієнтки той самий контакт не дублюється.
  constraint client_channels_client_value_uq unique (client_id, channel_type, value_normalized)
);
comment on table public.client_channels is
  'Контакти клієнток. Типи не взаємозамінні (PSID ≠ IGSID ≠ телефон ≠ посилання). Телефон/email/посилання можуть повторюватись у різних клієнток (родичі); API-ID — ні.';
-- Правило 3: зовнішній API-ID належить рівно одній клієнтці.
create unique index client_channels_api_id_uq
  on public.client_channels (channel_type, business_account_id, value_normalized)
  where channel_type in ('instagram_scoped_id', 'messenger_psid');
-- Не більше одного «основного» контакту кожного типу в клієнтки.
create unique index client_channels_one_primary_uq
  on public.client_channels (client_id, channel_type) where is_primary;
-- Пошук клієнтки за телефоном / посиланням (перевірка дубліката).
create index client_channels_lookup_idx on public.client_channels (channel_type, value_normalized);

-- 2.5 inquiries — звернення: кожен контакт клієнтки з наміром (навіть без запису).
create table public.inquiries (
  id                     uuid primary key default gen_random_uuid(),
  client_id              uuid not null references public.clients (id) on delete cascade,
  source                 public.inquiry_source not null,           -- джерело САМЕ цього звернення
  service_id             uuid references public.services (id) on delete restrict,  -- що цікавить (може бути невідомо)
  message                text check (length(message) <= 4000),     -- що написала клієнтка / коментар з форми
  preferred_time_note    text check (length(preferred_time_note) <= 500),  -- «п'ятниця після 14:00»
  intent                 public.inquiry_intent not null default 'other',
  urgency                public.inquiry_urgency not null default 'normal',
  status                 public.inquiry_status not null default 'new',
  next_action_at         timestamptz,                              -- коли наступна дія (вручну в R1)
  next_action_note       text check (length(next_action_note) <= 500),  -- яка саме дія
  lost_reason            public.lost_reason,                       -- лише для status = lost
  lost_note              text check (length(lost_note) <= 1000),
  utm_source             text check (length(utm_source) <= 200),   -- UTM-мітки (форма на сайті)
  utm_medium             text check (length(utm_medium) <= 200),
  utm_campaign           text check (length(utm_campaign) <= 200),
  privacy_notice_version text check (length(privacy_notice_version) <= 50),
                         -- яку версію інформації про обробку бачила клієнтка (обов'язково для форми)
  idempotency_key        uuid unique,                              -- захист від подвійної відправки форми (R1.5)
  created_by             uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  constraint inquiries_lost_reason_chk check (lost_reason is null or status = 'lost'),
  constraint inquiries_website_privacy_chk check (source <> 'website' or privacy_notice_version is not null)
);
comment on table public.inquiries is
  'Звернення: фіксуються з першого контакту, навіть без запису (головна прогалина baseline). intent / urgency / status — окремі поля (розд. 3.5).';
create index inquiries_client_idx on public.inquiries (client_id);
create index inquiries_status_next_action_idx on public.inquiries (status, next_action_at);
create index inquiries_created_at_idx on public.inquiries (created_at);

-- 2.6 appointments — записи на процедуру.
create table public.appointments (
  id                    uuid primary key default gen_random_uuid(),
  client_id             uuid not null references public.clients (id) on delete cascade,
  service_id            uuid not null references public.services (id) on delete restrict,
  inquiry_id            uuid references public.inquiries (id) on delete set null,       -- зі якого звернення
  parent_appointment_id uuid references public.appointments (id) on delete set null,    -- для корекції: первинна процедура
  starts_at             timestamptz not null,
  ends_at               timestamptz not null,
  duration_min          integer generated always as ((extract(epoch from (ends_at - starts_at)) / 60)::integer) stored,
                        -- тривалість на момент запису — обчислюється з часу, тож не може розійтися з ним
  price_pln             numeric(8,2) not null check (price_pln >= 0),  -- ціна на момент запису (знімок, не з services)
  status                public.appointment_status not null default 'scheduled',
  cancelled_by          public.cancelled_by,                           -- хто скасував
  cancellation_reason   text check (length(cancellation_reason) <= 1000),
  note                  text check (length(note) <= 4000),
  calendar_event_id     text,      -- ID події в Google-календарі — порожнє до R5
  calendar_sync_status  text,      -- стан синхронізації — порожнє до R5 (тип уточнимо в R5)
  created_by            uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint appointments_time_order_chk check (ends_at > starts_at),
  constraint appointments_max_length_chk check (ends_at - starts_at <= interval '12 hours'),
  constraint appointments_cancel_fields_chk
    check (status = 'cancelled' or (cancelled_by is null and cancellation_reason is null)),
  constraint appointments_not_own_parent_chk check (parent_appointment_id <> id),
  -- Головне правило: два ЗАПЛАНОВАНІ записи не можуть перетинатися в часі.
  -- '[)' — кінець не входить: запис 10:00–12:00 і наступний 12:00–13:00 сумісні.
  -- Скасовані / завершені / неявки не блокують час.
  constraint appointments_no_overlap
    exclude using gist (tstzrange(starts_at, ends_at, '[)') with &&)
    where (status = 'scheduled')
);
comment on table public.appointments is
  'Записи. Перетин запланованих записів неможливий (exclusion constraint). Не видаляються — скасовуються. Робочі години (пн–сб 10–21) база не примушує: Ірина може робити винятки.';
create index appointments_starts_at_idx on public.appointments (starts_at);
create index appointments_client_idx on public.appointments (client_id);
create index appointments_inquiry_idx on public.appointments (inquiry_id) where inquiry_id is not null;
create index appointments_parent_idx on public.appointments (parent_appointment_id) where parent_appointment_id is not null;

-- 2.7 appointment_changes — історія записів. Пише ЛИШЕ тригер, користувачі тільки читають.
create table public.appointment_changes (
  id             uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  change_type    public.change_type not null,         -- created / rescheduled / status_changed
  old_starts_at  timestamptz,                         -- що було…
  old_ends_at    timestamptz,
  new_starts_at  timestamptz,                         -- …що стало
  new_ends_at    timestamptz,
  old_status     public.appointment_status,
  new_status     public.appointment_status,
  reason         text check (length(reason) <= 1000), -- причина (передається з RPC або з cancellation_reason)
  actor_type     public.actor_type not null,          -- user / ai / integration / system
  changed_by     uuid references public.profiles (id) on delete set null,  -- хто з людей (якщо user)
  created_at     timestamptz not null default now()   -- коли
);
comment on table public.appointment_changes is
  'Історія створення, перенесень і змін статусу записів. Заповнюється тригером автоматично — незалежно від того, хто змінює запис.';
create index appointment_changes_appointment_idx on public.appointment_changes (appointment_id, created_at);

-- 2.8 consents — ЛИШЕ дані, що обробляються на підставі згоди (розд. 7.3).
create table public.consents (
  id                  uuid primary key default gen_random_uuid(),
  client_id           uuid not null references public.clients (id) on delete cascade,
  purpose             public.consent_purpose not null,      -- marketing / portfolio_photo / assessment_photo
  legal_basis         text not null default 'consent' check (legal_basis = 'consent'),  -- для однозначності аудиту
  status              public.consent_status not null default 'granted',
  granted_at          timestamptz not null default now(),
  withdrawn_at        timestamptz,
  channel             public.consent_channel not null,      -- де отримано
  text_version        text not null check (length(text_version) between 1 and 50),  -- версія тексту згоди
  evidence_inquiry_id uuid references public.inquiries (id) on delete set null,      -- доказ: звернення
  evidence_note       text check (length(evidence_note) <= 500),                     -- або опис (вручну)
  recorded_by         uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint consents_withdrawn_pair_chk check ((status = 'withdrawn') = (withdrawn_at is not null)),
  constraint consents_withdrawn_order_chk check (withdrawn_at >= granted_at)
);
comment on table public.consents is
  'Згоди (ст. 6(1)(a)): маркетинг, фото. Не видаляються — відкликаються (status=withdrawn). Галочка «ознайомилась з політикою» сюди НЕ пишеться — це inquiries.privacy_notice_version.';
-- Одна чинна згода на одну мету в клієнтки.
create unique index consents_one_active_uq on public.consents (client_id, purpose) where status = 'granted';

-- ============================================================================
-- 3. Функції й тригери
-- ============================================================================

-- 3.1 Хто є співробітником. SECURITY DEFINER — щоб читати profiles в обхід RLS
--     (інакше політика profiles посилалась би сама на себе).
create function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid());
$$;
comment on function private.is_staff() is 'true, якщо поточний користувач має рядок у profiles (Ірина або Євген).';

-- 3.2 updated_at = now() при кожній зміні рядка.
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger services_set_updated_at before update on public.services
  for each row execute function private.set_updated_at();
-- У clients — лише при зміні полів, які редагує людина
-- (оновлення last_activity_at тригером не повинно змінювати updated_at).
create trigger clients_set_updated_at
  before update of first_name, last_name, preferred_language, note, possible_duplicate_of on public.clients
  for each row execute function private.set_updated_at();
create trigger client_channels_set_updated_at before update on public.client_channels
  for each row execute function private.set_updated_at();
create trigger inquiries_set_updated_at before update on public.inquiries
  for each row execute function private.set_updated_at();
create trigger appointments_set_updated_at before update on public.appointments
  for each row execute function private.set_updated_at();
create trigger consents_set_updated_at before update on public.consents
  for each row execute function private.set_updated_at();

-- 3.3 clients.last_activity_at = now() при новому/зміненому зверненні чи записі.
create function private.touch_client_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.clients
     set last_activity_at = now()
   where id = new.client_id
     and last_activity_at < now();
  return null;
end;
$$;

create trigger inquiries_touch_client after insert or update on public.inquiries
  for each row execute function private.touch_client_activity();
create trigger appointments_touch_client after insert or update on public.appointments
  for each row execute function private.touch_client_activity();

-- 3.4 Історія записів. Пише в appointment_changes при створенні,
--     перенесенні (зміна starts_at/ends_at) і зміні статусу.
--     Причину й тип виконавця можна передати з RPC у межах транзакції:
--       select set_config('leo.change_reason', 'Клієнтка захворіла', true);
--       select set_config('leo.actor_type', 'ai', true);   -- з R3/R6; за замовчуванням user/system
create function private.log_appointment_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_actor  public.actor_type;
  v_reason text := nullif(current_setting('leo.change_reason', true), '');
begin
  v_actor := coalesce(
    nullif(current_setting('leo.actor_type', true), '')::public.actor_type,
    case when v_uid is null then 'system' else 'user' end::public.actor_type
  );

  if tg_op = 'INSERT' then
    insert into public.appointment_changes
      (appointment_id, change_type, new_starts_at, new_ends_at, new_status, reason, actor_type, changed_by)
    values
      (new.id, 'created', new.starts_at, new.ends_at, new.status, v_reason, v_actor, v_uid);
    return null;
  end if;

  if (new.starts_at, new.ends_at) is distinct from (old.starts_at, old.ends_at) then
    insert into public.appointment_changes
      (appointment_id, change_type, old_starts_at, old_ends_at, new_starts_at, new_ends_at,
       reason, actor_type, changed_by)
    values
      (new.id, 'rescheduled', old.starts_at, old.ends_at, new.starts_at, new.ends_at,
       v_reason, v_actor, v_uid);
  end if;

  if new.status is distinct from old.status then
    insert into public.appointment_changes
      (appointment_id, change_type, old_status, new_status, reason, actor_type, changed_by)
    values
      (new.id, 'status_changed', old.status, new.status,
       coalesce(v_reason, case when new.status = 'cancelled' then new.cancellation_reason end),
       v_actor, v_uid);
  end if;

  return null;
end;
$$;

create trigger appointments_log_change
  after insert or update of starts_at, ends_at, status on public.appointments
  for each row execute function private.log_appointment_change();

-- Функції не викликаються напряму: забираємо EXECUTE у всіх,
-- is_staff() дозволяємо authenticated (потрібна політикам RLS).
-- (Тригери спрацьовують незалежно від EXECUTE у користувача.)
revoke execute on function private.is_staff()              from public, anon, authenticated;
revoke execute on function private.set_updated_at()        from public, anon, authenticated;
revoke execute on function private.touch_client_activity() from public, anon, authenticated;
revoke execute on function private.log_appointment_change() from public, anon, authenticated;
grant execute on function private.is_staff() to authenticated, service_role;

-- ============================================================================
-- 4. Row Level Security
-- ============================================================================
-- Модель: обидві ролі (owner, admin) мають однаковий доступ до даних салону.
-- Які саме дії дозволені (читати / додавати / змінювати / видаляти) — визначають
-- GRANT-и (розділ 5); політика лише відповідає на питання «чи це співробітник».
-- (select …) навколо функцій — щоб PostgreSQL рахував їх один раз на запит, а не на рядок.
-- anon не отримує жодної політики → бачить 0 рядків навіть за наявності прав.

alter table public.profiles            enable row level security;
alter table public.services            enable row level security;
alter table public.clients             enable row level security;
alter table public.client_channels     enable row level security;
alter table public.inquiries           enable row level security;
alter table public.appointments        enable row level security;
alter table public.appointment_changes enable row level security;
alter table public.consents            enable row level security;

-- profiles: співробітники бачать обидва профілі; змінювати можна лише свій (і лише ім'я — див. GRANT).
create policy profiles_staff_select on public.profiles
  for select to authenticated
  using ((select private.is_staff()));
create policy profiles_self_update on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy services_staff_all on public.services
  for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy clients_staff_all on public.clients
  for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy client_channels_staff_all on public.client_channels
  for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy inquiries_staff_all on public.inquiries
  for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy appointments_staff_all on public.appointments
  for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy appointment_changes_staff_select on public.appointment_changes
  for select to authenticated
  using ((select private.is_staff()));
create policy consents_staff_all on public.consents
  for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

-- ============================================================================
-- 5. Права (авто-GRANT вимкнено — усе явно)
-- ============================================================================
-- authenticated (Ірина, Євген після входу):
grant select                         on public.profiles            to authenticated;
grant update (display_name)          on public.profiles            to authenticated;  -- роль змінити не можна
grant select, insert, update         on public.services            to authenticated;  -- без delete: active=false
grant select, insert, update, delete on public.clients             to authenticated;  -- delete = повне видалення (RODO)
grant select, insert, update, delete on public.client_channels     to authenticated;  -- прибрати помилковий контакт
grant select, insert, update, delete on public.inquiries           to authenticated;  -- прибрати помилкове звернення
grant select, insert, update         on public.appointments        to authenticated;  -- без delete: скасування
grant select                         on public.appointment_changes to authenticated;  -- пише лише тригер
grant select, insert, update         on public.consents            to authenticated;  -- без delete: відкликання

-- service_role (сервер Next.js із secret key; обходить RLS): повні права.
grant select, insert, update, delete on
  public.profiles, public.services, public.clients, public.client_channels,
  public.inquiries, public.appointments, public.appointment_changes, public.consents
  to service_role;

-- anon: нічого.
