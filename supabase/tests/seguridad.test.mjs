import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'fs'
const db = new PGlite()
const OWNER = '11111111-1111-1111-1111-111111111111', OTHER = '22222222-2222-2222-2222-222222222222'

await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth; create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
  grant usage on schema auth to anon, authenticated; grant usage on schema public to anon, authenticated;
  insert into auth.users values ('${OWNER}','kenia@x.com'),('${OTHER}','intruso@x.com');
`)
await db.exec(readFileSync('/home/claude/cosmetologia-app/supabase/schema.sql', 'utf8'))
await db.exec(`insert into public.app_owner (user_id) select id from auth.users where email='kenia@x.com';
 grant select,insert,update,delete on all tables in schema public to authenticated;
 grant select,insert,update,delete on all tables in schema public to anon;`) // simula el grant por defecto de Supabase
// el REVOKE del esquema ya corrió antes; lo repetimos para simular el estado final real de Supabase
await db.exec(`revoke all on public.app_owner, public.patients, public.appointments, public.booking_settings from anon;`)

let pass = 0, fail = 0
const as = async (role, sub, sql, params) => {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub','${sub ?? ''}',false);`)
  try { return { ok: true, res: await db.query(sql, params) } }
  catch (e) { return { ok: false, err: e.message, code: e.code } }
  finally { await db.exec('reset role') }
}
const check = (name, cond, extra='') => { cond ? pass++ : fail++; console.log(cond ? 'PASS' : 'FAIL', name, cond ? '' : extra) }

// fechas: próximo miércoles >= 4 días adelante y un domingo
const d = (n) => { const x = new Date(); x.setDate(x.getDate()+n); return x.toISOString().slice(0,10) }
let wed = 4; while (new Date(d(wed)+'T12:00:00').getDay() !== 3) wed++
let sun = 4; while (new Date(d(sun)+'T12:00:00').getDay() !== 0) sun++
const W = d(wed), S = d(sun)

// ajustes: habilitar y definir tratamientos (como lo haría Kenia)
let r = await as('authenticated', OWNER, `update booking_settings set enabled=true, tratamientos='[{"nombre":"Facial","duracion":60},{"nombre":"Masaje","duracion":90}]'::jsonb where id=1`)
check('dueña puede editar ajustes', r.ok, r.err)
r = await as('authenticated', OTHER, `update booking_settings set enabled=false where id=1`)
const en = await db.query(`select enabled from booking_settings`)
check('otro usuario autenticado NO puede editar ajustes', en.rows[0].enabled === true)

// anon no lee tablas
for (const t of ['patients','appointments','booking_settings','app_owner']) {
  r = await as('anon', null, `select * from ${t}`); check(`anon NO puede leer ${t}`, !r.ok, JSON.stringify(r.res?.rows))
}
r = await as('authenticated', OTHER, `select count(*)::int c from appointments`); check('usuario ajeno ve 0 citas (RLS)', r.ok && r.res.rows[0].c === 0)
r = await as('authenticated', OTHER, `insert into appointments(fecha,hora) values ('${W}','10:00')`); check('usuario ajeno NO puede insertar citas', !r.ok)

// paciente + cita manual de Kenia 10:00-11:00
await as('authenticated', OWNER, `insert into patients(nombre) values ('Ana')`)
r = await as('authenticated', OWNER, `insert into appointments(fecha,hora,duracion,estado) values ('${W}','10:00',60,'programada')`); check('Kenia agenda cita manual', r.ok, r.err)
r = await as('authenticated', OWNER, `insert into appointments(fecha,hora,duracion,estado) values ('${W}','10:30',60,'programada')`)
check('empalme manual bloqueado (23P01)', !r.ok && r.code === '23P01', r.err)
r = await as('authenticated', OWNER, `insert into appointments(fecha,hora,duracion,estado) values ('${W}','11:00',60,'programada')`); check('cita contigua 11:00 permitida', r.ok, r.err)

// funciones públicas
const req = (nombre, tel, f, h, t, n='') => as('anon', null, `select public.public_request_appointment($1,$2,$3,$4,$5,$6) r`, [nombre, tel, f, h, t, n])
r = await as('anon', null, `select * from public.public_busy_slots($1,$2)`, [W, W])
check('anon ve horarios ocupados sin nombres', r.ok && r.res.rows.length === 2 && Object.keys(r.res.rows[0]).join() === 'fecha,hora,duracion', JSON.stringify(r.res?.rows))
r = await req('Lucía Ramos','449 111 2233',W,'10:00','Facial'); check('solicitud sobre horario ocupado → slot_taken', !r.ok && r.err.includes('slot_taken'), r.err)
r = await req('Lucía Ramos','449 111 2233',W,'10:30','Facial'); check('solicitud que se empalma a medias → slot_taken', !r.ok && r.err.includes('slot_taken'), r.err)
r = await req('Lucía Ramos','4491112233',W,'12:00','Facial'); check('solicitud válida 12:00', r.ok && r.res.rows[0].r.duracion === 60, r.err)
r = await as('authenticated', OWNER, `select estado, origen, solicitante_nombre, solicitante_telefono from appointments where origen='publica'`)
check('queda pendiente con datos del solicitante', r.res.rows[0].estado==='pendiente' && r.res.rows[0].solicitante_telefono==='4491112233', JSON.stringify(r.res.rows))
r = await req('Pedro Gómez','4492223344',W,'12:30','Masaje'); check('pendiente también aparta horario (12:30 choca con 12:00-13:00)', !r.ok && r.err.includes('slot_taken'), r.err)
r = await req('Pedro Gómez','4492223344',W,'13:00','Masaje'); check('Masaje 13:00-14:30 válido (duración sale de ajustes)', r.ok, r.err)
r = await req('Pedro Gómez','4492223344',W,'15:00','Hackeado'); check('tratamiento inexistente rechazado', !r.ok && r.err.includes('invalid_treatment'), r.err)
r = await req('Pedro Gómez','4492223344',W,'15:00','Facial'); r = await req('Pedro Gómez','4492223344',W,'16:00','Facial')
check('más de 2 pendientes por teléfono → too_many_requests', !r.ok && r.err.includes('too_many_requests'), r.err)
r = await req('Zo','4493334455',W,'16:00','Facial'); check('nombre muy corto rechazado', !r.ok && r.err.includes('invalid_name'), r.err)
r = await req('Zoe Pérez','123',W,'16:00','Facial'); check('teléfono inválido rechazado', !r.ok && r.err.includes('invalid_phone'), r.err)
r = await req('Zoe Pérez','4493334455',S,'12:00','Facial'); check('domingo cerrado rechazado', !r.ok && r.err.includes('day_closed'), r.err)
r = await req('Zoe Pérez','4493334455',W,'09:00','Facial'); check('antes de apertura rechazado', !r.ok && r.err.includes('outside_hours'), r.err)
r = await req('Zoe Pérez','4493334455',W,'17:30','Facial'); check('termina después del cierre rechazado', !r.ok && r.err.includes('outside_hours'), r.err)
r = await req('Zoe Pérez','4493334455',W,'16:10','Facial'); check('hora fuera de intervalo rechazada', !r.ok && r.err.includes('invalid_time'), r.err)
r = await req('Zoe Pérez','4493334455',d(-1),'12:00','Facial'); check('fecha pasada rechazada', !r.ok && (r.err.includes('too_soon')||r.err.includes('day_closed')), r.err)
r = await req('Zoe Pérez','4493334455',d(120),'12:00','Facial'); check('demasiado lejos rechazado', !r.ok && (r.err.includes('too_far')||r.err.includes('day_closed')), r.err)

// paciente no puede modificar nada
for (const sql of [`update appointments set estado='cancelada'`, `delete from appointments`, `insert into appointments(fecha,hora) values ('${W}','16:00')`]) {
  r = await as('anon', null, sql); check('anon NO puede: '+sql.split(' ').slice(0,3).join(' '), !r.ok)
}
const cnt = await db.query(`select count(*)::int c from appointments where estado<>'cancelada'`); check('ninguna cita fue alterada', cnt.rows[0].c === 5, cnt.rows[0].c)

// rechazar libera horario
await as('authenticated', OWNER, `update appointments set estado='rechazada' where solicitante_nombre='Lucía Ramos'`)
r = await req('Marta Ruiz','4495556677',W,'12:00','Facial'); check('al rechazar, el horario se libera', r.ok, r.err)
// reactivar una cancelada empalmada falla
r = await as('authenticated', OWNER, `update appointments set estado='pendiente' where solicitante_nombre='Lucía Ramos'`); check('no se puede reactivar cita empalmada', !r.ok && r.code==='23P01', r.err)
// ajustes deshabilitados
await as('authenticated', OWNER, `update booking_settings set enabled=false`)
r = await req('Marta Ruiz','4495556677',W,'14:30','Facial'); check('reservas deshabilitadas rechazan', !r.ok && r.err.includes('booking_disabled'), r.err)
r = await as('anon', null, `select * from public.public_busy_slots($1,$2)`, [W, W]); check('deshabilitado no expone horarios', r.ok && r.res.rows.length === 0)
console.log(`\n${pass} pasaron, ${fail} fallaron`)
