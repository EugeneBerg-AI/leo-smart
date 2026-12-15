-- ДЕМО-ДАНІ R1: 10 ВИГАДАНИХ клієнток для перегляду й тестування застосунку (не для продакшн-клієнток).
--
-- Позначки, за якими їх видаляє demo-r1-cleanup.sql:
--   * нотатка клієнтки починається з «[ДЕМО]»;
--   * телефони +48 500 000 101 … 110 (вигадані).
-- Імена, телефони, профілі — вигадані; збіг зі справжніми людьми випадковий.
--
-- Дати — ВІДНОСНО сьогодні за Варшавою (скрипт можна запустити в будь-який день):
--   d(0, '12:00') = сьогодні 12:00, d(-1, …) = вчора, d(3, …) = через 3 дні.
--
-- Запуск (лише з «так» Євгена — пише в хмарну базу):
--   npx supabase db query --remote --yes -f supabase/seed/demo-r1.sql
-- Повторний запуск зупиниться з помилкою, якщо демо-дані вже є (спершу cleanup).
--
-- Що покриває (сценарії для екранів):
--   Сьогодні  — нове звернення (1), «чекає відповіді» (2), дія на сьогодні (3), прострочена дія (4),
--               записи на сьогодні (5, 6), вчорашній візит без статусу (7)
--   Календар  — тиждень: сьогодні 2 записи, завтра 1, корекція через 3 дні; скасований (10) не видно
--   Картка    — завершений візит + корекція (8), неявка й скасування (10), перенесений запис з історією (6),
--               «можливий дублікат» (10 → 7, той самий телефон: мама й донька), форма з сайту + UTM (9)
--   Статуси   — new, awaiting_irina, awaiting_client, booked, closed, lost (з причиною)
--   Джерела   — facebook_page, messenger, instagram, facebook_group, phone, referral, website, other

do $$
declare
  v_today date := (now() at time zone 'Europe/Warsaw')::date;
  c uuid[] := array[]::uuid[];    -- id клієнток 1…10
  i uuid;                          -- id звернення
  a uuid;                          -- id запису
  a_parent uuid;

  -- послуги
  s_brows uuid;  s_brows_corr uuid;  s_lips uuid;  s_liner uuid;  s_lash uuid;  s_consult uuid;  s_mn_lips uuid;
begin
  if exists (select 1 from public.clients where note like '[ДЕМО]%')
     or exists (select 1 from public.client_channels where channel_type = 'phone'
                  and value_normalized between '+48500000101' and '+48500000110') then
    raise exception 'Демо-дані вже є. Спершу запустіть supabase/seed/demo-r1-cleanup.sql';
  end if;

  select id into s_brows      from public.services where code = 'brows_primary';
  select id into s_brows_corr from public.services where code = 'brows_correction';
  select id into s_lips       from public.services where code = 'lips_primary';
  select id into s_liner      from public.services where code = 'eyeliner_primary';
  select id into s_lash       from public.services where code = 'lashline_primary';
  select id into s_consult    from public.services where code = 'consultation';
  select id into s_mn_lips    from public.services where code = 'mn_lips';

  -- ---------------------------------------------------------------- клієнтки
  -- (first_name, last_name, мова, нотатка)
  with ins as (
    insert into public.clients (first_name, last_name, preferred_language, note)
    values
      ('Олена',     'Коваль',      'uk', '[ДЕМО] Нове звернення сьогодні'),
      ('Marta',     'Nowak',       'pl', '[ДЕМО] Хоче перекрити старий перманент — надішле фото'),
      ('Анна',      'Шевчук',      'uk', '[ДЕМО] Дописати про вільний час'),
      ('Ирина',     'Смирнова',    'ru', '[ДЕМО] Прострочена наступна дія'),
      ('Katarzyna', 'Wiśniewska',  'pl', '[ДЕМО] Любить ранкові години'),
      ('Юлія',      'Бондар',      'uk', '[ДЕМО] Прийшла за рекомендацією Наталії'),
      ('Agnieszka', 'Lewandowska', 'pl', '[ДЕМО] Була вчора — позначити візит'),
      ('Наталья',   'Морозова',    'ru', '[ДЕМО] Постійна клієнтка, корекція брів'),
      ('Софія',     'Ткаченко',    'uk', '[ДЕМО] Заявка з сайту, дорого'),
      ('Zofia',     'Lewandowska', 'pl', '[ДЕМО] Донька Agnieszki — той самий телефон')
    returning id, first_name
  )
  select array_agg(id order by array_position(
    array['Олена','Marta','Анна','Ирина','Katarzyna','Юлія','Agnieszka','Наталья','Софія','Zofia'], first_name))
    into c from ins;

  -- 10 — можливий дублікат 7 (той самий телефон)
  update public.clients set possible_duplicate_of = c[7] where id = c[10];

  -- ---------------------------------------------------------------- контакти
  insert into public.client_channels (client_id, channel_type, value_normalized, value_display, source, is_primary)
  values
    (c[1],  'phone', '+48500000101', '+48 500 000 101', 'manual', true),
    (c[2],  'phone', '+48500000102', '+48 500 000 102', 'manual', true),
    (c[2],  'facebook_profile_url', 'https://www.facebook.com/marta.demo.test', 'facebook.com/marta.demo.test', 'manual', false),
    (c[3],  'phone', '+48500000103', '+48 500 000 103', 'manual', true),
    (c[3],  'instagram_profile_url', 'https://www.instagram.com/anna.demo.test', '@anna.demo.test', 'manual', false),
    (c[4],  'phone', '+48500000104', '+48 500 000 104', 'manual', true),
    (c[5],  'phone', '+48500000105', '+48 500 000 105', 'manual', true),
    (c[6],  'phone', '+48500000106', '+48 500 000 106', 'manual', true),
    (c[6],  'instagram_profile_url', 'https://www.instagram.com/yulia.demo.test', '@yulia.demo.test', 'manual', false),
    (c[7],  'phone', '+48500000107', '+48 500 000 107', 'manual', true),
    (c[8],  'phone', '+48500000108', '+48 500 000 108', 'manual', true),
    (c[8],  'facebook_profile_url', 'https://www.facebook.com/profile.php?id=100000000000108', 'facebook.com/profile.php?id=100000000000108', 'manual', false),
    (c[9],  'phone', '+48500000109', '+48 500 000 109', 'web_form', true),
    (c[10], 'phone', '+48500000107', '+48 500 000 107', 'manual', true),   -- той самий, що в 7
    (c[10], 'phone', '+48500000110', '+48 500 000 110', 'manual', false),
    (c[10], 'instagram_profile_url', 'https://www.instagram.com/zofia.demo.test', '@zofia.demo.test', 'manual', false);

  -- ---------------------------------------------------------------- звернення
  -- 1. Нове (сторінка FB), сьогодні
  insert into public.inquiries (client_id, source, service_id, message, intent, status, created_at)
  values (c[1], 'facebook_page', s_brows, 'Добрий день! Скільки коштують пудрові брови і чи є час наступного тижня?',
          'price_question', 'new', now() - interval '2 hours');

  -- 2. Чекає відповіді Ірини (Messenger): оцінка старого перманенту
  insert into public.inquiries (client_id, source, service_id, message, intent, status, created_at)
  values (c[2], 'messenger', s_brows, 'Mam stary makijaż brwi sprzed 5 lat, czy da się go poprawić?',
          'old_pmu_assessment', 'awaiting_irina', now() - interval '2 days');

  -- 3. Приймає рішення (Instagram), наступна дія — сьогодні
  insert into public.inquiries (client_id, source, service_id, message, intent, status,
                                next_action_at, next_action_note, created_at)
  values (c[3], 'instagram', s_lips, 'Цікавить перманент губ, але думаю над датою.',
          'booking_request', 'awaiting_client',
          (v_today + time '10:00') at time zone 'Europe/Warsaw', 'Написати про вільні вікна в п''ятницю',
          now() - interval '4 days');

  -- 4. Приймає рішення (група FB), дія прострочена на 2 дні
  insert into public.inquiries (client_id, source, service_id, message, intent, status,
                                next_action_at, next_action_note, created_at)
  values (c[4], 'facebook_group', s_liner, 'Сколько стоит стрелка? Увидела вас в группе.',
          'price_question', 'awaiting_client',
          ((v_today - 2) + time '10:00') at time zone 'Europe/Warsaw', 'Уточнити, чи підходить субота',
          now() - interval '6 days');

  -- 5. Записалась (телефон) → запис сьогодні 12:00
  insert into public.inquiries (client_id, source, service_id, intent, status, created_at)
  values (c[5], 'phone', s_brows, 'booking_request', 'booked', now() - interval '9 days')
  returning id into i;
  insert into public.appointments (client_id, service_id, inquiry_id, starts_at, ends_at, price_pln, note)
  values (c[5], s_brows, i,
          (v_today + time '12:00') at time zone 'Europe/Warsaw',
          (v_today + time '14:00') at time zone 'Europe/Warsaw', 500, 'Пудрові брови');

  -- 6. Записалась (рекомендація) → запис спершу на завтра, потім перенесений на сьогодні 16:00 (історія змін)
  insert into public.inquiries (client_id, source, service_id, intent, status, created_at)
  values (c[6], 'referral', s_lips, 'booking_request', 'booked', now() - interval '5 days')
  returning id into i;
  insert into public.appointments (client_id, service_id, inquiry_id, starts_at, ends_at, price_pln)
  values (c[6], s_lips, i,
          ((v_today + 1) + time '15:00') at time zone 'Europe/Warsaw',
          ((v_today + 1) + time '17:00') at time zone 'Europe/Warsaw', 550)
  returning id into a;
  perform set_config('leo.change_reason', 'Клієнтка попросила раніше', true);
  update public.appointments
     set starts_at = (v_today + time '16:00') at time zone 'Europe/Warsaw',
         ends_at   = (v_today + time '18:00') at time zone 'Europe/Warsaw'
   where id = a;
  perform set_config('leo.change_reason', '', true);

  -- 7. Записалась (сторінка FB) → візит учора, статус не позначено (блок «Позначте вчорашні візити»)
  insert into public.inquiries (client_id, source, service_id, intent, status, created_at)
  values (c[7], 'facebook_page', s_lash, 'booking_request', 'booked', now() - interval '12 days')
  returning id into i;
  insert into public.appointments (client_id, service_id, inquiry_id, starts_at, ends_at, price_pln)
  values (c[7], s_lash, i,
          ((v_today - 1) + time '14:00') at time zone 'Europe/Warsaw',
          ((v_today - 1) + time '15:30') at time zone 'Europe/Warsaw', 350);

  -- 8. Постійна: брови 35 днів тому (завершено) + корекція через 3 дні
  insert into public.inquiries (client_id, source, service_id, intent, status, created_at)
  values (c[8], 'facebook_page', s_brows, 'booking_request', 'booked', now() - interval '45 days')
  returning id into i;
  insert into public.appointments (client_id, service_id, inquiry_id, starts_at, ends_at, price_pln)
  values (c[8], s_brows, i,
          ((v_today - 35) + time '11:00') at time zone 'Europe/Warsaw',
          ((v_today - 35) + time '13:00') at time zone 'Europe/Warsaw', 500)
  returning id into a_parent;
  update public.appointments set status = 'completed' where id = a_parent;
  insert into public.appointments (client_id, service_id, inquiry_id, parent_appointment_id, starts_at, ends_at, price_pln, note)
  values (c[8], s_brows_corr, i, a_parent,
          ((v_today + 3) + time '10:00') at time zone 'Europe/Warsaw',
          ((v_today + 3) + time '11:30') at time zone 'Europe/Warsaw', 300, 'Корекція через ~5 тижнів');

  -- 9. Заявка з сайту (UTM з реклами), втрачено — дорого
  insert into public.inquiries (client_id, source, service_id, message, preferred_time_note, intent, status,
                                lost_reason, lost_note, utm_source, utm_medium, utm_campaign,
                                privacy_notice_version, created_at)
  values (c[9], 'website', s_liner, 'Хочу стрілку, але бюджет до 400 zł.', 'сб · ранок (10–13)',
          'booking_request', 'lost', 'price', 'Запропонувала міжвійку — відмовилась',
          'facebook', 'paid', 'demo_grudzien', '2026-12-v1', now() - interval '10 days');

  -- 10. Instagram: питання про догляд — закрито; неявка тиждень тому; скасований запис післязавтра
  insert into public.inquiries (client_id, source, service_id, message, intent, status, created_at)
  values (c[10], 'instagram', s_mn_lips, 'Czy po mikroigłowaniu mogę iść na basen?', 'aftercare', 'closed',
          now() - interval '20 days');
  insert into public.inquiries (client_id, source, service_id, intent, status, created_at)
  values (c[10], 'other', s_consult, 'booking_request', 'booked', now() - interval '14 days')
  returning id into i;
  insert into public.appointments (client_id, service_id, inquiry_id, starts_at, ends_at, price_pln)
  values (c[10], s_consult, i,
          ((v_today - 7) + time '17:00') at time zone 'Europe/Warsaw',
          ((v_today - 7) + time '17:30') at time zone 'Europe/Warsaw', 0)
  returning id into a;
  update public.appointments set status = 'no_show' where id = a;
  insert into public.appointments (client_id, service_id, inquiry_id, starts_at, ends_at, price_pln)
  values (c[10], s_mn_lips, i,
          ((v_today + 2) + time '15:00') at time zone 'Europe/Warsaw',
          ((v_today + 2) + time '16:00') at time zone 'Europe/Warsaw', 150)
  returning id into a;
  update public.appointments
     set status = 'cancelled', cancelled_by = 'client', cancellation_reason = 'Змінилися плани, напише пізніше'
   where id = a;

  -- Маркетингова згода — у клієнтки з сайту
  insert into public.consents (client_id, purpose, channel, text_version, evidence_note)
  values (c[9], 'marketing', 'web_form', 'mkt-2026-12-v1', 'ДЕМО');

  raise notice 'Демо-дані створено: % клієнток', array_length(c, 1);
end;
$$;
