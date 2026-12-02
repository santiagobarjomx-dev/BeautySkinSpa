import { uid } from '../storage.js'
import { normalizeSettings, validateRequest } from '../utils/booking.js'

const read = (k, d) => {
  try { const raw = localStorage.getItem(k); return raw ? JSON.parse(raw) : d } catch { return d }
}
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* sin almacenamiento */ } }

// Modo demostración: todo vive en este navegador. Sirve para probar sin Supabase,
// pero un paciente en otro teléfono NO vería estos datos.
export const localApi = {
  requiresAuth: false,
  isDemo: true,
  async getSession() { return { local: true } },
  onAuthChange() { return () => {} },
  async signIn() {},
  async signOut() {},

  async list(name) { return read(`cosm.${name}`, []) },
  async sync(name, upserts, deletes) {
    const map = new Map(read(`cosm.${name}`, []).map((i) => [i.id, i]))
    upserts.forEach((i) => map.set(i.id, i))
    deletes.forEach((i) => map.delete(i.id))
    write(`cosm.${name}`, [...map.values()])
  },
  async getSettings() { return normalizeSettings(read('cosm.settings', null)) },
  async saveSettings(s) { write('cosm.settings', s) },

  async getPublicSettings() { return normalizeSettings(read('cosm.settings', null)) },
  async getBusySlots(desde, hasta) {
    if (!normalizeSettings(read('cosm.settings', null)).enabled) return []
    return read('cosm.appointments', [])
      .filter((a) => ['pendiente', 'programada', 'completada'].includes(a.estado) && a.fecha >= desde && a.fecha <= hasta)
      .map((a) => ({ fecha: a.fecha, hora: a.hora, duracion: a.duracion }))
  },
  async requestAppointment(r) {
    const settings = normalizeSettings(read('cosm.settings', null))
    const appts = read('cosm.appointments', [])
    const v = validateRequest(settings, appts, r)
    const appt = {
      id: uid(), patientId: '', fecha: r.fecha, hora: r.hora, duracion: v.duracion, estado: 'pendiente',
      tratamiento: r.tratamiento, notas: (r.notas ?? '').slice(0, 300), precio: 0, pagos: [], reagendada: 0,
      solicitanteNombre: v.nombre, solicitanteTelefono: v.telefono, origen: 'publica',
    }
    write('cosm.appointments', [...appts, appt])
    return { id: appt.id, fecha: appt.fecha, hora: appt.hora, duracion: v.duracion, tratamiento: appt.tratamiento }
  },
}
