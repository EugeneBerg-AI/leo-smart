-- R1.3 · Записи й календар: RPC-функції для застосунку.
--
-- Що додає ця міграція:
--   1. create_appointment      — новий запис (послуга → тривалість і ціна на момент запису,
--                                зв'язок зі зверненням, звернення → «Записалась»);
--   2. reschedule_appointment  — перенесення (лише запланований запис);
--   3. cancel_appointment      — скасування: хто скасував + причина (обов'язкова);
--   4. set_appointment_outcome — «Завершено» / «Не прийшла» (лише після початку запису);
--   5. calendar_appointments   — записи за період для календаря (день / тиждень).
--
-- Перетин записів, як і раніше, забороняє САМА БАЗА — exclusion constraint
-- appointments_no_overlap (R1.0). Функції лише перехоплюють його помилку (23P01)
-- і додають, З ЯКИМ записом перетин: повідомлення 'appointment_overlap',
-- у DETAIL — id того запису. Застосунок за цим id показує «Цей час зайнятий: 10:00–12:30».
-- Дві одночасні спроби зайняти той самий час однаково не пройдуть: перевіряє constraint,
-- а не попередній SELECT.
--
-- Історію (appointment_changes) пише тригер log_appointment_change (R1.0). Функції передають
-- йому причину й тип виконавця через set_config(..., true) — значення живуть до кінця
-- транзакції; після зміни функція їх очищає, щоб вони не потрапили в наступні зміни
-- тієї ж транзакції.
--
-- Дата й час приходять з інтерфейсу як МІСЦЕВІ (Europe/Warsaw): p_date + p_time.
-- У timestamptz (UTC у базі) переводить база: (дата + час) AT TIME ZONE 'Europe/Warsaw' —
-- перехід на літній / зимовий час PostgreSQL враховує сам (як наступна дія в R1.2).
--
-- Коди помилок (застосунок перекладає їх у зрозумілі тексти):
--   23P01 appointment_overlap — час зайнятий (DETAIL = id запису, з яким перетин);
--   P0002 … not found         — запис / клієнтку / послугу / звернення не знайдено (або RLS не показує);
--   22023 …                   — неправильне значення (порожня причина, тривалість поза 5–720 хв тощо);
--   55000 …                   — дія неможлива в цьому стані (перенести скасований запис,
--                               позначити «Завершено» запис, що ще не почався).
--
-- Безпека — як у R1.2: SECURITY INVOKER (діють RLS і GRANT), search_path = '',
-- EXECUTE лише authenticated і service_role.

-- ============================================================================
-- 1. Новий запис
-- ============================================================================
-- p_duration_min / p_price_pln: NULL — взяти з послуги (Ірина може змінити: складний випадок,
--   знижка). Тривалість не зберігається окремо: ends_at = starts_at + тривалість,
--   а appointments.duration_min обчислюється з них (R1.0).
-- p_inquiry_id: звернення, з якого запис. Має належати тій самій клієнтці.
--   Статус звернення → 'booked' через set_inquiry_status (правила R1.2: наступна дія лишається);
--   якщо в зверненні ще не вказана послуга — підставляємо послугу запису.
-- Неактивну послугу для НОВОГО запису обрати не можна (у старих записах вона лишається).
-- Час у минулому дозволено: Ірина може внести запис заднім числом.
-- Робочі години база не перевіряє (R1.0: Ірина може робити винятки) — підказує інтерфейс.

create function public.create_appointment(
  p_client_id    uuid,
  p_service_id   uuid,
  p_date         date,
  p_time         time,
  p_inquiry_id   uuid                default null,
  p_duration_min integer             default null,
  p_price_pln    numeric             default null,
  p_note         text                default null,
  p_actor        public.actor_type   default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_duration    integer;
  v_price       numeric(8,2);
  v_active      boolean;
  v_inq_client  uuid;
  v_starts      timestamptz;
  v_ends        timestamptz;
  v_id          uuid;
  v_conflict    uuid;
begin
  if p_date is null or p_time is null then
    raise exception 'date and time are required' using errcode = '22023';
  end if;

  perform 1 from public.clients where id = p_client_id;
  if not found then
    raise exception 'client not found' using errcode = 'P0002';
  end if;

  select s.duration_min, s.price_pln, s.active
    into v_duration, v_price, v_active
    from public.services s
   where s.id = p_service_id;
  if not found then
    raise exception 'service not found' using errcode = 'P0002';
  end if;
  if not v_active then
    raise exception 'service is not active' using errcode = '22023';
  end if;

  if p_duration_min is not null then
    if p_duration_min not between 5 and 720 then
      raise exception 'duration must be 5..720 minutes' using errcode = '22023';
    end if;
    v_duration := p_duration_min;
  end if;

  if p_price_pln is not null then
    if p_price_pln < 0 or p_price_pln > 999999.99 then
      raise exception 'price out of range' using errcode = '22023';
    end if;
    v_price := p_price_pln;
  end if;

  if p_inquiry_id is not null then
    select i.client_id into v_inq_client from public.inquiries i where i.id = p_inquiry_id;
    if not found then
      raise exception 'inquiry not found' using errcode = 'P0002';
    end if;
    if v_inq_client <> p_client_id then
      raise exception 'inquiry belongs to another client' using errcode = '22023';
    end if;
  end if;

  v_starts := (p_date + p_time) at time zone 'Europe/Warsaw';
  v_ends   := v_starts + make_interval(mins => v_duration);

  if p_actor is not null then
    perform set_config('leo.actor_type', p_actor::text, true);
  end if;

  begin
    insert into public.appointments
      (client_id, service_id, inquiry_id, starts_at, ends_at, price_pln, note)
    values
      (p_client_id, p_service_id, p_inquiry_id, v_starts, v_ends, v_price,
       nullif(btrim(p_note), ''))
    returning id into v_id;
  exception when exclusion_violation then
    select a.id into v_conflict
      from public.appointments a
     where a.status = 'scheduled'
       and tstzrange(a.starts_at, a.ends_at, '[)') && tstzrange(v_starts, v_ends, '[)')
     order by a.starts_at
     limit 1;
    raise exception 'appointment_overlap'
      using errcode = '23P01', detail = coalesce(v_conflict::text, '');
  end;

  perform set_config('leo.actor_type', '', true);

  if p_inquiry_id is not null then
    perform public.set_inquiry_status(p_inquiry_id, 'booked');
    update public.inquiries
       set service_id = p_service_id
     where id = p_inquiry_id
       and service_id is null;
  end if;

  return v_id;
end;
$$;

comment on function public.create_appointment(uuid, uuid, date, time, uuid, integer, numeric, text, public.actor_type) is
  'Новий запис: дата й час за Варшавою; тривалість і ціна — з послуги (або вказані); звернення → booked. Перетин → 23P01 appointment_overlap (DETAIL = id запису).';

-- ============================================================================
-- 2. Перенесення
-- ============================================================================
-- Лише запланований запис (скасований / завершений не переносять — створюють новий).
-- p_duration_min: NULL — лишити поточну тривалість.
-- p_reason: необов'язкова причина («клієнтка попросила») — потрапляє в історію.
-- Той самий час — нічого не робимо (і не пишемо порожній рядок в історію).
-- SELECT … FOR UPDATE: блокує рядок, щоб паралельна дія не змінила статус між перевіркою й оновленням.

create function public.reschedule_appointment(
  p_appointment_id uuid,
  p_date           date,
  p_time           time,
  p_duration_min   integer           default null,
  p_reason         text              default null,
  p_actor          public.actor_type default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status    public.appointment_status;
  v_old_start timestamptz;
  v_old_end   timestamptz;
  v_starts    timestamptz;
  v_ends      timestamptz;
  v_conflict  uuid;
begin
  if p_date is null or p_time is null then
    raise exception 'date and time are required' using errcode = '22023';
  end if;
  if p_duration_min is not null and p_duration_min not between 5 and 720 then
    raise exception 'duration must be 5..720 minutes' using errcode = '22023';
  end if;

  select a.status, a.starts_at, a.ends_at
    into v_status, v_old_start, v_old_end
    from public.appointments a
   where a.id = p_appointment_id
     for update;
  if not found then
    raise exception 'appointment not found' using errcode = 'P0002';
  end if;
  if v_status <> 'scheduled' then
    raise exception 'only scheduled appointments can be rescheduled' using errcode = '55000';
  end if;

  v_starts := (p_date + p_time) at time zone 'Europe/Warsaw';
  v_ends   := v_starts + coalesce(make_interval(mins => p_duration_min), v_old_end - v_old_start);

  if v_starts = v_old_start and v_ends = v_old_end then
    return;
  end if;

  perform set_config('leo.change_reason', coalesce(nullif(btrim(p_reason), ''), ''), true);
  if p_actor is not null then
    perform set_config('leo.actor_type', p_actor::text, true);
  end if;

  begin
    update public.appointments
       set starts_at = v_starts,
           ends_at   = v_ends
     where id = p_appointment_id;
  exception when exclusion_violation then
    select a.id into v_conflict
      from public.appointments a
     where a.status = 'scheduled'
       and a.id <> p_appointment_id
       and tstzrange(a.starts_at, a.ends_at, '[)') && tstzrange(v_starts, v_ends, '[)')
     order by a.starts_at
     limit 1;
    raise exception 'appointment_overlap'
      using errcode = '23P01', detail = coalesce(v_conflict::text, '');
  end;

  perform set_config('leo.change_reason', '', true);
  perform set_config('leo.actor_type', '', true);
end;
$$;

comment on function public.reschedule_appointment(uuid, date, time, integer, text, public.actor_type) is
  'Перенесення запланованого запису (дата й час за Варшавою, тривалість — та сама або вказана). Перетин → 23P01 appointment_overlap.';

-- ============================================================================
-- 3. Скасування
-- ============================================================================
-- Хто скасував (клієнтка / студія) і причина — обов'язкові (кнопки-підказки в інтерфейсі).
-- Причина йде в cancellation_reason; тригер історії бере її звідти сам.
-- Скасований запис час не блокує (constraint лише для scheduled) — слот одразу вільний.
-- Статус звернення НЕ змінюємо: що далі з клієнткою (перезапис, втрачено) — вирішує Ірина.

create function public.cancel_appointment(
  p_appointment_id uuid,
  p_cancelled_by   public.cancelled_by,
  p_reason         text,
  p_actor          public.actor_type default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status public.appointment_status;
  v_reason text := nullif(btrim(p_reason), '');
begin
  if p_cancelled_by is null then
    raise exception 'cancelled_by is required' using errcode = '22023';
  end if;
  if v_reason is null then
    raise exception 'cancellation reason is required' using errcode = '22023';
  end if;
  if length(v_reason) > 1000 then
    raise exception 'cancellation reason is too long' using errcode = '22023';
  end if;

  select a.status into v_status
    from public.appointments a
   where a.id = p_appointment_id
     for update;
  if not found then
    raise exception 'appointment not found' using errcode = 'P0002';
  end if;
  if v_status <> 'scheduled' then
    raise exception 'only scheduled appointments can be cancelled' using errcode = '55000';
  end if;

  if p_actor is not null then
    perform set_config('leo.actor_type', p_actor::text, true);
  end if;

  update public.appointments
     set status              = 'cancelled',
         cancelled_by        = p_cancelled_by,
         cancellation_reason = v_reason
   where id = p_appointment_id;

  perform set_config('leo.actor_type', '', true);
end;
$$;

comment on function public.cancel_appointment(uuid, public.cancelled_by, text, public.actor_type) is
  'Скасування запланованого запису: хто скасував + причина (обов''язково). Звернення не змінюється.';

-- ============================================================================
-- 4. «Завершено» / «Не прийшла»
-- ============================================================================
-- Лише після початку запису (starts_at <= now()): позначити майбутній візит «завершеним» —
-- помилка дотику.
-- Дозволено: scheduled → completed | no_show, а також completed ↔ no_show
-- (виправити помилку). Скасований запис не змінюється.
-- Повернути в scheduled не можна: якщо клієнтка таки прийде пізніше — новий запис.

create function public.set_appointment_outcome(
  p_appointment_id uuid,
  p_status         public.appointment_status,
  p_actor          public.actor_type default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status public.appointment_status;
  v_starts timestamptz;
begin
  if p_status is null or p_status not in ('completed', 'no_show') then
    raise exception 'outcome must be completed or no_show' using errcode = '22023';
  end if;

  select a.status, a.starts_at into v_status, v_starts
    from public.appointments a
   where a.id = p_appointment_id
     for update;
  if not found then
    raise exception 'appointment not found' using errcode = 'P0002';
  end if;
  if v_status = 'cancelled' then
    raise exception 'cancelled appointment cannot get an outcome' using errcode = '55000';
  end if;
  if v_starts > now() then
    raise exception 'appointment has not started yet' using errcode = '55000';
  end if;
  if v_status = p_status then
    return;
  end if;

  if p_actor is not null then
    perform set_config('leo.actor_type', p_actor::text, true);
  end if;

  update public.appointments
     set status = p_status
   where id = p_appointment_id;

  perform set_config('leo.actor_type', '', true);
end;
$$;

comment on function public.set_appointment_outcome(uuid, public.appointment_status, public.actor_type) is
  'Підсумок візиту: completed / no_show (лише після початку; completed ↔ no_show — виправлення).';

-- ============================================================================
-- 5. Календар: записи за період
-- ============================================================================
-- p_from — перший день (за Варшавою), p_days — скільки днів (1 = день, 7 = тиждень; до 42).
-- Межі періоду рахуються за Варшавою: [p_from 00:00, p_from + p_days 00:00) місцевого часу.
-- Повертає також місцеві дату й час — інтерфейсу не треба перераховувати часові пояси.
-- Скасовані записи не повертаються: вони не займають час (історія — у картці клієнтки).
-- Назва послуги — трьома мовами (мову обирає інтерфейс).

create function public.calendar_appointments(
  p_from date,
  p_days integer default 7
)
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
  duration_min  integer,
  price_pln     numeric,
  status        public.appointment_status,
  note          text,
  inquiry_id    uuid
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
         a.duration_min, a.price_pln, a.status, a.note, a.inquiry_id
    from public.appointments a
    join public.clients  c on c.id = a.client_id
    join public.services s on s.id = a.service_id
   where a.status <> 'cancelled'
     and a.starts_at >= (p_from::timestamp at time zone 'Europe/Warsaw')
     and a.starts_at <  ((p_from + least(greatest(p_days, 1), 42))::timestamp at time zone 'Europe/Warsaw')
   order by a.starts_at;
$$;

comment on function public.calendar_appointments(date, integer) is
  'Записи (крім скасованих) за p_days днів від p_from за Варшавою, з місцевими датою й часом.';

-- ============================================================================
-- 6. Права
-- ============================================================================

revoke execute on function public.create_appointment(uuid, uuid, date, time, uuid, integer, numeric, text, public.actor_type) from public, anon;
revoke execute on function public.reschedule_appointment(uuid, date, time, integer, text, public.actor_type)                 from public, anon;
revoke execute on function public.cancel_appointment(uuid, public.cancelled_by, text, public.actor_type)                     from public, anon;
revoke execute on function public.set_appointment_outcome(uuid, public.appointment_status, public.actor_type)                from public, anon;
revoke execute on function public.calendar_appointments(date, integer)                                                      from public, anon;

grant execute on function public.create_appointment(uuid, uuid, date, time, uuid, integer, numeric, text, public.actor_type) to authenticated, service_role;
grant execute on function public.reschedule_appointment(uuid, date, time, integer, text, public.actor_type)                 to authenticated, service_role;
grant execute on function public.cancel_appointment(uuid, public.cancelled_by, text, public.actor_type)                     to authenticated, service_role;
grant execute on function public.set_appointment_outcome(uuid, public.appointment_status, public.actor_type)                to authenticated, service_role;
grant execute on function public.calendar_appointments(date, integer)                                                      to authenticated, service_role;
