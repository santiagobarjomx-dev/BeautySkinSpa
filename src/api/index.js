import { localApi } from './localApi.js'
import { supabaseApi } from './supabaseApi.js'

const configured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)

// Con las variables de Supabase configuradas se usa la nube; si no, el modo demostración local.
export const api = configured ? supabaseApi : localApi

export function friendlyError(err) {
  if (err?.code === '23P01') return 'Ya se encuentra ocupado este espacio.'
  return 'No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.'
}
