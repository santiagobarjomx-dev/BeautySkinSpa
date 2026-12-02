-- =====================================================================
--  Beauty Skin Spa · Esquema de base de datos (Supabase / PostgreSQL)
--  Pégalo completo en Supabase > SQL Editor > New query > Run
-- =====================================================================

-- ---------- 1. Dueña de la app (solo ella puede leer/escribir datos) ----------
create table if not exists public.app_owner (
  id      int  primary key default 1 check (id = 1),
  user_id uuid not null references auth.users (id) on delete cascade
);

create or replace function public.is_owner()
returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.app_owner where user_id = auth.uid()) $$;

-- ---------- 2. Pacientes ----------
create table if not exists public.patients (
  id              uuid primary key default gen_random_uuid(),
  nombre          text not null,
  edad            text not null default '',
  fecha_inicio    date,
  telefono        text not null default '',
  emergencia      text not null default '',
  placas_termicas text not null default '',
  email           text not null default '',
  notas           text not null default '',
  historia        jsonb not null default '[]',
  created_at      timestamptz not null default now()
);

-- ---------- 3. Citas ----------
create table if not exists public.appointments (
  id                  uuid primary key default gen_random_uuid(),
  patient_id          uuid references public.patients (id) on delete cascade,
  fecha               date not null,
  hora                time not null,
  duracion            int  not null default 60 check (duracion between 5 and 480),
  estado              text not null default 'programada'
                      check (estado in ('pendiente','programada','completada','cancelada','rechazada')),
  tratamiento         text not null default '',
  notas               text not null default '',
  precio              numeric(10,2) not null default 0,
  pagos               jsonb not null default '[]',
  reagendada          int  not null default 0,
  solicitante_nombre  text,
  solicitante_telefono text,
  origen              text not null default 'manual' check (origen in ('manual','publica')),
  created_at          timestamptz not null default now(),
  start_at timestamp generated always as (fecha + hora) stored,
  end_at   timestamp generated always as (fecha + hora + duracion * interval '1 minute') stored
);

-- Garantía a nivel base de datos: dos citas activas NUNCA pueden empalmarse
-- (aunque dos personas intenten reservar el mismo horario al mismo tiempo).
alter table public.appointments drop constraint if exists appointments_sin_empalmes;
alter table public.appointments add constraint appointments_sin_empalmes
  exclude using gist (tsrange(start_at, end_at, '[)') with &&)
  where (estado in ('pendiente','programada','completada'));

create index if not exists appointments_fecha_idx on public.appointments (fecha);

-- ---------- 4. Ajustes de reservas en línea ----------
create table if not exists public.booking_settings (
  id                int primary key default 1 check (id = 1),
  enabled           boolean not null default false,
  nombre_negocio    text not null default 'Beauty Skin Spa',
  mensaje           text not null default '',
  whatsapp          text not null default '',
  zona_horaria      text not null default 'America/Mexico_City',
  dias_atencion     int[] not null default '{1,2,3,4,5,6}',      -- 0=domingo ... 6=sábado
  hora_inicio       time not null default '10:00',
  hora_fin          time not null default '18:00',
  paso_min          int  not null default 30 check (paso_min between 5 and 240),
  anticipacion_horas int not null default 12 check (anticipacion_horas >= 0),
  dias_adelante     int  not null default 30 check (dias_adelante between 1 and 180),
  dias_bloqueados   date[] not null default '{}',
  tratamientos      jsonb not null default '[{"nombre":"Facial","duracion":60}]'
);
insert into public.booking_settings (id) values (1) on conflict (id) do nothing;

-- ---------- 5. Seguridad: solo la dueña toca las tablas ----------
alter table public.app_owner         enable row level security;
alter table public.patients          enable row level security;
alter table public.appointments      enable row level security;
alter table public.booking_settings  enable row level security;

revoke all on public.app_owner, public.patients, public.appointments, public.booking_settings from anon;

drop policy if exists owner_all on public.patients;
drop policy if exists owner_all on public.appointments;
drop policy if exists owner_all on public.booking_settings;
create policy owner_all on public.patients         for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy owner_all on public.appointments     for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy owner_all on public.booking_settings for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- ---------- 6. Funciones públicas (lo ÚNICO que ven y hacen los pacientes) ----------

-- 6.1 Configuración visible para la página de reservas
create or replace function public.public_booking_settings()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select jsonb_build_object(
      'enabled', enabled, 'nombre_negocio', nombre_negocio, 'mensaje', mensaje,
      'whatsapp', whatsapp, 'zona_horaria', zona_horaria, 'dias_atencion', dias_atencion,
      'hora_inicio', to_char(hora_inicio,'HH24:MI'), 'hora_fin', to_char(hora_fin,'HH24:MI'),
      'paso_min', paso_min, 'anticipacion_horas', anticipacion_horas, 'dias_adelante', dias_adelante,
      'dias_bloqueados', dias_bloqueados, 'tratamientos', tratamientos)
    from public.booking_settings where id = 1
  ), jsonb_build_object('enabled', false))
$$;

-- 6.2 Horarios ocupados (SIN nombres ni datos de pacientes)
create or replace function public.public_busy_slots(p_desde date, p_hasta date)
returns table (fecha date, hora text, duracion int)
language sql stable security definer set search_path = public
as $$
  select a.fecha, to_char(a.hora,'HH24:MI'), a.duracion
  from public.appointments a
  where a.estado in ('pendiente','programada','completada')
    and a.fecha between p_desde and least(p_hasta, p_desde + 62)
    and exists (select 1 from public.booking_settings where id = 1 and enabled)
$$;

-- 6.3 Solicitar una cita. La duración sale de los ajustes, no del paciente.
create or replace function public.public_request_appointment(
  p_nombre text, p_telefono text, p_fecha date, p_hora time,
  p_tratamiento text, p_notas text default ''
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  s        public.booking_settings;
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_tel    text := regexp_replace(coalesce(p_telefono, ''), '[^0-9]', '', 'g');
  v_dur    int;
  v_now    timestamp;
  v_start  timestamp;
  v_end    timestamp;
  v_id     uuid;
begin
  select * into s from public.booking_settings where id = 1;
  if not found or not s.enabled then raise exception 'booking_disabled'; end if;
  if p_fecha is null or p_hora is null then raise exception 'invalid_time'; end if;
  if char_length(v_nombre) < 3 or char_length(v_nombre) > 80 then raise exception 'invalid_name'; end if;
  if char_length(v_tel) < 10 or char_length(v_tel) > 15 then raise exception 'invalid_phone'; end if;

  select (t->>'duracion')::int into v_dur
  from jsonb_array_elements(s.tratamientos) t
  where t->>'nombre' = p_tratamiento limit 1;
  if v_dur is null then raise exception 'invalid_treatment'; end if;

  v_now   := now() at time zone s.zona_horaria;
  v_start := p_fecha + p_hora;
  v_end   := v_start + v_dur * interval '1 minute';

  if not (extract(dow from p_fecha)::int = any (s.dias_atencion)) then raise exception 'day_closed'; end if;
  if p_fecha = any (s.dias_bloqueados) then raise exception 'day_closed'; end if;
  if v_start < v_now + s.anticipacion_horas * interval '1 hour' then raise exception 'too_soon'; end if;
  if p_fecha > v_now::date + s.dias_adelante then raise exception 'too_far'; end if;
  if p_hora < s.hora_inicio or v_end > (p_fecha + s.hora_fin) then raise exception 'outside_hours'; end if;
  if (extract(epoch from (p_hora - s.hora_inicio)) / 60)::int % s.paso_min <> 0 then raise exception 'invalid_time'; end if;

  -- freno anti-abuso
  if (select count(*) from public.appointments
      where estado = 'pendiente' and solicitante_telefono = v_tel) >= 2
     or (select count(*) from public.appointments where estado = 'pendiente') >= 40 then
    raise exception 'too_many_requests';
  end if;

  begin
    insert into public.appointments
      (fecha, hora, duracion, estado, tratamiento, notas, solicitante_nombre, solicitante_telefono, origen)
    values
      (p_fecha, p_hora, v_dur, 'pendiente', p_tratamiento, left(btrim(coalesce(p_notas, '')), 300), v_nombre, v_tel, 'publica')
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'slot_taken';
  end;

  return jsonb_build_object('id', v_id, 'fecha', p_fecha, 'hora', to_char(p_hora,'HH24:MI'),
                            'duracion', v_dur, 'tratamiento', p_tratamiento);
end
$$;

revoke all on function public.public_booking_settings()                                   from public;
revoke all on function public.public_busy_slots(date, date)                               from public;
revoke all on function public.public_request_appointment(text, text, date, time, text, text) from public;
grant execute on function public.public_booking_settings()                                   to anon, authenticated;
grant execute on function public.public_busy_slots(date, date)                               to anon, authenticated;
grant execute on function public.public_request_appointment(text, text, date, time, text, text) to anon, authenticated;

-- ---------- 7. PASO FINAL (después de crear el usuario de Kenia) ----------
-- Cambia el correo por el de ella y ejecuta SOLO esta línea:
-- insert into public.app_owner (user_id) select id from auth.users where email = 'correo-de-kenia@ejemplo.com';
