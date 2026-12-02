import { toISO, parseISO } from './dates.js'

export const DEFAULT_SETTINGS = {
  enabled: false,
  nombre_negocio: 'Beauty Skin Spa',
  mensaje: '',
  whatsapp: '',
  zona_horaria: 'America/Mexico_City',
  dias_atencion: [1, 2, 3, 4, 5, 6], // 0 = domingo
  hora_inicio: '10:00',
  hora_fin: '18:00',
  paso_min: 30,
  anticipacion_horas: 12,
  dias_adelante: 30,
  dias_bloqueados: [],
  tratamientos: [{ nombre: 'Facial', duracion: 60 }],
}

const hhmm = (t) => (typeof t === 'string' ? t.slice(0, 5) : t)

export function normalizeSettings(row) {
  const s = { ...DEFAULT_SETTINGS, ...(row ?? {}) }
  s.hora_inicio = hhmm(s.hora_inicio)
  s.hora_fin = hhmm(s.hora_fin)
  s.dias_atencion = (s.dias_atencion ?? []).map(Number)
  s.dias_bloqueados = s.dias_bloqueados ?? []
  s.tratamientos = Array.isArray(s.tratamientos) ? s.tratamientos : []
  return s
}

export const toMin = (hhmmStr) => {
  const [h, m] = hhmmStr.split(':').map(Number)
  return h * 60 + m
}
export const minToHHMM = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`

// Fecha y hora actuales en la zona horaria del salón (no la del celular del paciente)
export function nowInZone(tz = 'America/Mexico_City') {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).map((p) => [p.type, p.value])
  )
  return { fecha: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) }
}

const dayNumber = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d) / 86400000
}
// minutos absolutos de una fecha + hora, para comparar sin zonas horarias
const stamp = (iso, minutes) => dayNumber(iso) * 1440 + minutes

export function addDaysISO(iso, n) {
  const d = parseISO(iso)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

export function dayOpen(settings, iso, now = nowInZone(settings.zona_horaria)) {
  if (iso < now.fecha || iso > addDaysISO(now.fecha, settings.dias_adelante)) return false
  if (settings.dias_bloqueados.includes(iso)) return false
  return settings.dias_atencion.includes(parseISO(iso).getDay())
}

// Horarios de un día para un tratamiento de `duracion` minutos.
// estado: 'libre' | 'ocupado'. Los horarios ya pasados o sin anticipación no se muestran.
export function slotsFor(settings, iso, duracion, busy, now = nowInZone(settings.zona_horaria)) {
  if (!dayOpen(settings, iso, now)) return []
  const start = toMin(settings.hora_inicio)
  const end = toMin(settings.hora_fin)
  const minStamp = stamp(now.fecha, now.minutes) + settings.anticipacion_horas * 60
  const dayBusy = busy.filter((b) => b.fecha === iso).map((b) => [toMin(b.hora), toMin(b.hora) + Number(b.duracion)])
  const out = []
  for (let t = start; t + duracion <= end; t += settings.paso_min) {
    if (stamp(iso, t) < minStamp) continue
    const clash = dayBusy.some(([s, e]) => t < e && s < t + duracion)
    out.push({ hora: minToHHMM(t), estado: clash ? 'ocupado' : 'libre' })
  }
  return out
}

// Mismas reglas que la función SQL; se usa solo en el modo demostración (sin Supabase).
export function validateRequest(settings, appointments, req, now = nowInZone(settings.zona_horaria)) {
  const fail = (code) => { throw new Error(code) }
  if (!settings.enabled) fail('booking_disabled')
  const nombre = (req.nombre ?? '').trim()
  const tel = (req.telefono ?? '').replace(/\D/g, '')
  if (nombre.length < 3 || nombre.length > 80) fail('invalid_name')
  if (tel.length < 10 || tel.length > 15) fail('invalid_phone')
  const t = settings.tratamientos.find((x) => x.nombre === req.tratamiento)
  if (!t) fail('invalid_treatment')
  if (!dayOpen(settings, req.fecha, now)) {
    if (req.fecha < now.fecha) fail('too_soon')
    if (req.fecha > addDaysISO(now.fecha, settings.dias_adelante)) fail('too_far')
    fail('day_closed')
  }
  const start = toMin(req.hora)
  if (stamp(req.fecha, start) < stamp(now.fecha, now.minutes) + settings.anticipacion_horas * 60) fail('too_soon')
  if (start < toMin(settings.hora_inicio) || start + t.duracion > toMin(settings.hora_fin)) fail('outside_hours')
  if ((start - toMin(settings.hora_inicio)) % settings.paso_min !== 0) fail('invalid_time')
  const pend = appointments.filter((a) => a.estado === 'pendiente')
  if (pend.filter((a) => a.solicitanteTelefono === tel).length >= 2 || pend.length >= 40) fail('too_many_requests')
  const clash = appointments.some(
    (a) => ['pendiente', 'programada', 'completada'].includes(a.estado) && a.fecha === req.fecha &&
      start < toMin(a.hora) + Number(a.duracion) && toMin(a.hora) < start + t.duracion
  )
  if (clash) fail('slot_taken')
  return { duracion: t.duracion, nombre, telefono: tel }
}

export const BOOKING_ERRORS = {
  slot_taken: 'Ya se encuentra ocupado este espacio. Elige otro horario.',
  too_many_requests: 'Ya tienes solicitudes pendientes. Espera a que te confirmen antes de pedir otra.',
  too_soon: 'Ese horario ya no está disponible. Elige uno con más anticipación.',
  too_far: 'Todavía no se puede agendar en esa fecha.',
  day_closed: 'Ese día no hay atención. Elige otra fecha.',
  outside_hours: 'Ese horario está fuera del horario de atención.',
  invalid_time: 'Ese horario no es válido. Elige otro.',
  invalid_name: 'Escribe tu nombre completo.',
  invalid_phone: 'Escribe un teléfono válido de 10 dígitos.',
  invalid_treatment: 'Elige un tratamiento de la lista.',
  booking_disabled: 'Las reservas en línea no están disponibles por ahora.',
}
export const bookingError = (err) =>
  BOOKING_ERRORS[Object.keys(BOOKING_ERRORS).find((k) => err?.message?.includes(k))] ??
  'No pudimos enviar tu solicitud. Revisa tu conexión e inténtalo de nuevo.'
