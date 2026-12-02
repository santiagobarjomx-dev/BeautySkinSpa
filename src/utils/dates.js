export const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']
export const DIAS = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom']

const pad = (n) => String(n).padStart(2, '0')

// Fecha local en formato YYYY-MM-DD (sin problemas de zona horaria)
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const todayISO = () => toISO(new Date())

export const parseISO = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const formatLong = (iso) => {
  if (!iso) return ''
  const d = parseISO(iso)
  return `${d.getDate()} de ${MESES[d.getMonth()].toLowerCase()} de ${d.getFullYear()}`
}

export const formatShort = (iso) => {
  if (!iso) return ''
  const d = parseISO(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

// Matriz de 6 semanas (lunes a domingo) para el mes dado
export function monthGrid(year, month) {
  const first = new Date(year, month, 1)
  const offset = (first.getDay() + 6) % 7
  const start = new Date(year, month, 1 - offset)
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    return { iso: toISO(d), day: d.getDate(), inMonth: d.getMonth() === month }
  })
}

// Normaliza fechas que vienen de Excel (Date, texto dd/mm/aaaa o aaaa-mm-dd)
export function normalizeDate(value) {
  if (!value) return ''
  if (value instanceof Date && !isNaN(value)) return toISO(value)
  const s = String(value).trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/)
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3]
    return `${y}-${pad(m[2])}-${pad(m[1])}`
  }
  return ''
}
