-- R1.1 · services.code — стабільний код послуги
--
-- Навіщо:
--   1. Ідемпотентне внесення довідника (supabase/seed/services.sql): INSERT … ON CONFLICT (code)
--      оновлює ціну/тривалість, а не створює дублікат.
--   2. Одноразовий імпорт із Google Таблиць голосового агента після R1 (рішення 14.12):
--      там послуги вже мають коди (brows_primary, lips_correction …) — зіставлення без вгадувань за назвою.
--
-- Таблиця порожня (перевірено перед міграцією), тому NOT NULL додається одразу без значення за замовчуванням.
-- Права: окремих GRANT не потрібно — UPDATE на services уже надано authenticated у r1_schema
-- (для нової колонки діють права на рівні таблиці).

alter table public.services
  add column code text not null
    check (code ~ '^[a-z][a-z0-9_]{1,59}$');  -- лише латиниця в нижньому регістрі, цифри, «_»

alter table public.services
  add constraint services_code_uq unique (code);

comment on column public.services.code is
  'Стабільний код послуги (напр. brows_primary). Не змінюється після створення; для імпорту й ідемпотентних оновлень довідника.';
