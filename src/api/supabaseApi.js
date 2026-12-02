import { createClient } from '@supabase/supabase-js'
import { patientToRow, rowToPatient, apptToRow, rowToAppt, settingsToRow } from './mappers.js'
import { normalizeSettings } from '../utils/booking.js'

// El cliente solo se crea si hay variables de entorno (si no, la app usa el modo demostración)
export const supabase = import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY
  ? createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
  : null

const fromRow = { patients: rowToPatient, appointments: rowToAppt }
const toRow = { patients: patientToRow, appointments: apptToRow }

// Las escrituras se hacen una tras otra (p. ej. crear paciente y luego la cita que depende de él)
let chain = Promise.resolve()
const enqueue = (fn) => {
  const run = chain.then(fn)
  chain = run.catch(() => {})
  return run
}
async function must(query) {
  const { data, error } = await query
  if (error) throw error
  return data
}

export const supabaseApi = {
  requiresAuth: true,
  isDemo: false,

  // ---- acceso de Kenia ----
  async getSession() {
    const { data } = await supabase.auth.getSession()
    return data.session
  },
  onAuthChange(cb) {
    const { data } = supabase.auth.onAuthStateChange((_e, session) => cb(session))
    return () => data.subscription.unsubscribe()
  },
  async signIn(email, password) {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  },
  signOut: () => supabase.auth.signOut(),

  // ---- datos (solo Kenia) ----
  async list(name) {
    const rows = await must(supabase.from(name).select('*').order('created_at'))
    return rows.map(fromRow[name])
  },
  sync(name, upserts, deletes) {
    return enqueue(async () => {
      if (upserts.length) await must(supabase.from(name).upsert(upserts.map(toRow[name])))
      if (deletes.length) await must(supabase.from(name).delete().in('id', deletes.map((d) => d.id)))
    })
  },
  async getSettings() {
    return normalizeSettings(await must(supabase.from('booking_settings').select('*').eq('id', 1).maybeSingle()))
  },
  saveSettings(s) {
    return enqueue(() => must(supabase.from('booking_settings').upsert(settingsToRow(s))))
  },

  // ---- página pública (solo funciones seguras, sin acceso a tablas) ----
  async getPublicSettings() {
    return normalizeSettings(await must(supabase.rpc('public_booking_settings')))
  },
  getBusySlots: (desde, hasta) => must(supabase.rpc('public_busy_slots', { p_desde: desde, p_hasta: hasta })),
  requestAppointment: (r) =>
    must(supabase.rpc('public_request_appointment', {
      p_nombre: r.nombre, p_telefono: r.telefono, p_fecha: r.fecha,
      p_hora: r.hora, p_tratamiento: r.tratamiento, p_notas: r.notas || '',
    })),

  // Sube a la nube los datos que Kenia ya capturó en este navegador (modo demo)
  async uploadLocal(patients, appointments) {
    await this.sync('patients', patients, [])
    await this.sync('appointments', appointments, [])
  },
}
