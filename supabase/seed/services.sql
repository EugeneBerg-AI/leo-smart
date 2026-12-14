-- Довідник послуг Leo Luxe (дані, не схема).
-- Джерело: таблиця послуг голосового агента «Leo Luxe Assistant» (updated_at 2026-10-19), передав Євген 14.12.2026.
-- Застосування: npx supabase db query --remote --yes -f supabase/seed/services.sql
-- Ідемпотентно: повторний запуск оновлює назви/ціни/тривалості за кодом, дублікатів не створює.
--
-- Вікно корекції (correction_from_days / _to_days) = 30–60 днів — лише для первинних процедур
-- перманентного макіяжу (правило студії: не раніше ніж через 1 місяць і не пізніше ніж через 2).
-- Корекції, мікронідлінг і консультація вікна не мають (NULL).
-- Поле active тут не чіпаємо при оновленні: якщо Ірина вимкне послугу в застосунку, повторний запуск її не ввімкне.

insert into public.services
  (code, name_uk, name_pl, name_ru, price_pln, duration_min, correction_from_days, correction_to_days, sort_order)
values
  ('brows_primary',              'Перманентний макіяж брів',          'Makijaż permanentny brwi',             'Перманентный макияж бровей',       500.00, 120,   30,   60,  10),
  ('brows_correction',           'Корекція перманенту брів',          'Korekta makijażu permanentnego brwi',  'Коррекция перманента бровей',      300.00,  90, null, null,  20),
  ('lips_primary',               'Перманентний макіяж губ',           'Makijaż permanentny ust',              'Перманентный макияж губ',          550.00, 120,   30,   60,  30),
  ('lips_correction',            'Корекція перманенту губ',           'Korekta makijażu permanentnego ust',   'Коррекция перманента губ',         300.00, 120, null, null,  40),
  ('eyeliner_primary',           'Класична стрілка',                  'Kreska klasyczna',                     'Классическая стрелка',             600.00, 180,   30,   60,  50),
  ('eyeliner_correction',        'Корекція класичної стрілки',        'Korekta kreski klasycznej',            'Коррекция классической стрелки',   300.00, 120, null, null,  60),
  ('lashline_primary',           'Міжвійка',                          'Kreska międzyrzęsowa',                 'Межресничка',                      350.00,  90,   30,   60,  70),
  ('lashline_correction',        'Корекція міжвійки',                 'Korekta kreski międzyrzęsowej',        'Коррекция межреснички',            200.00,  60, null, null,  80),
  ('eyeliner_shaded_primary',    'Стрілка з розтушовуванням',         'Kreska cieniowana',                    'Стрелка с растушевкой',            650.00, 180,   30,   60,  90),
  ('eyeliner_shaded_correction', 'Корекція стрілки з розтушовуванням','Korekta kreski cieniowanej',           'Коррекция стрелки с растушевкой',  300.00, 120, null, null, 100),
  ('mn_lips',                    'Мікронідлінг губ',                  'Mikroigłowanie ust',                   'Микронидлинг губ',                 150.00,  60, null, null, 110),
  ('mn_scalp',                   'Мікронідлінг шкіри голови',         'Mikroigłowanie skóry głowy',           'Микронидлинг кожи головы',         200.00,  60, null, null, 120),
  ('mn_scars',                   'Мікронідлінг рубців і розтяжок',    'Mikroigłowanie blizn i rozstępów',     'Микронидлинг рубцов и растяжок',   200.00,  60, null, null, 130),
  ('consultation',               'Консультація',                      'Konsultacja',                          'Консультация',                       0.00,  30, null, null, 140)
on conflict (code) do update set
  name_uk              = excluded.name_uk,
  name_pl              = excluded.name_pl,
  name_ru              = excluded.name_ru,
  price_pln            = excluded.price_pln,
  duration_min         = excluded.duration_min,
  correction_from_days = excluded.correction_from_days,
  correction_to_days   = excluded.correction_to_days,
  sort_order           = excluded.sort_order,
  updated_at           = now();
