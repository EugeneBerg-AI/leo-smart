-- R1.2 · Звернення: статус, причина втрати, наступна дія.
--
-- Що додає ця міграція:
--   1. CHECK «втрачено → є причина» (раніше база перевіряла лише зворотне:
--      причина можлива тільки при status = 'lost');
--   2. RPC set_inquiry_status — зміна статусу кнопками з правилами в одному місці;
--   3. RPC set_inquiry_next_action — наступна дія «на день» з урахуванням Europe/Warsaw.
--
-- Нове звернення для наявної клієнтки застосунок вставляє звичайним INSERT
-- (RLS і GRANT з R1.0 це вже дозволяють) — окрема функція не потрібна.
--
-- Безпека — як у 20261214202420_r1_2_clients_rpc: SECURITY INVOKER (діють RLS і GRANT),
-- search_path = '', EXECUTE лише authenticated і service_role.

-- ============================================================================
-- 1. Втрачене звернення завжди має причину
-- ============================================================================
-- Висновок baseline: причину втрати треба знати, щоб бачити, де губляться клієнтки
-- (дорого? не відповіла?). Тому «Втрачено» без причини база не прийме.
-- Наявні рядки (усі зі статусом new) перевірку проходять.

alter table public.inquiries
  add constraint inquiries_lost_needs_reason_chk
  check (status <> 'lost' or lost_reason is not null);

-- ============================================================================
-- 2. Зміна статусу
-- ============================================================================
-- Правила:
--   * 'lost' — потрібна причина (p_lost_reason), інакше помилка 22023
--     (зрозуміліша за порушення CHECK);
--   * будь-який інший статус — причина й примітка втрати очищаються
--     (Ірина передумала: «Втрачено» → «Чекаємо клієнтку»);
--   * 'lost' і 'closed' — наступна дія очищається: закрите звернення
--     не повинно з'являтися в «Сьогодні» (R1.4) як справа на день;
--   * 'booked' наступну дію НЕ чіпає (запис зроблено, але, може, треба надіслати адресу).
-- Якщо звернення не знайдено (або RLS його не показує) — помилка P0002.

create function public.set_inquiry_status(
  p_inquiry_id  uuid,
  p_status      public.inquiry_status,
  p_lost_reason public.lost_reason default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_status = 'lost' and p_lost_reason is null then
    raise exception 'lost_reason is required for status lost' using errcode = '22023';
  end if;

  update public.inquiries
     set status           = p_status,
         lost_reason      = case when p_status = 'lost' then p_lost_reason end,
         lost_note        = case when p_status = 'lost' then lost_note end,
         next_action_at   = case when p_status in ('lost', 'closed') then null else next_action_at end,
         next_action_note = case when p_status in ('lost', 'closed') then null else next_action_note end
   where id = p_inquiry_id;

  if not found then
    raise exception 'inquiry not found' using errcode = 'P0002';
  end if;
end;
$$;

comment on function public.set_inquiry_status(uuid, public.inquiry_status, public.lost_reason) is
  'Статус звернення кнопками: lost — з причиною; інший статус очищає причину; lost/closed очищають наступну дію.';

-- ============================================================================
-- 3. Наступна дія
-- ============================================================================
-- Ірина обирає ДЕНЬ (кнопки «Сьогодні / Завтра / Через 3 дні / Через тиждень» або дата),
-- а не точний час. Зберігаємо цей день о 10:00 за Варшавою — початок робочого дня Ірини:
--   (дата + 10:00)::timestamp AT TIME ZONE 'Europe/Warsaw' → timestamptz (UTC у базі),
--   перехід на літній / зимовий час PostgreSQL враховує сам.
-- Запит «справи на сьогодні» (R1.4): (next_action_at at time zone 'Europe/Warsaw')::date = сьогодні.
-- p_date = NULL — прибрати наступну дію (і нотатку до неї).

create function public.set_inquiry_next_action(
  p_inquiry_id uuid,
  p_date       date,
  p_note       text default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.inquiries
     set next_action_at   = case when p_date is null then null
                                 else (p_date + time '10:00') at time zone 'Europe/Warsaw' end,
         next_action_note = case when p_date is null then null
                                 else nullif(btrim(p_note), '') end
   where id = p_inquiry_id;

  if not found then
    raise exception 'inquiry not found' using errcode = 'P0002';
  end if;
end;
$$;

comment on function public.set_inquiry_next_action(uuid, date, text) is
  'Наступна дія на день (10:00 Europe/Warsaw) з короткою нотаткою; NULL — прибрати.';

-- ============================================================================
-- 4. Права
-- ============================================================================

revoke execute on function public.set_inquiry_status(uuid, public.inquiry_status, public.lost_reason) from public, anon;
revoke execute on function public.set_inquiry_next_action(uuid, date, text)                        from public, anon;

grant execute on function public.set_inquiry_status(uuid, public.inquiry_status, public.lost_reason) to authenticated, service_role;
grant execute on function public.set_inquiry_next_action(uuid, date, text)                        to authenticated, service_role;
