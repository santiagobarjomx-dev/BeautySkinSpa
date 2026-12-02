const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
export const fmtTime = (min) =>
  `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

const FREE = ['cancelada', 'rechazada']

// Devuelve la cita que se empalma con `candidate` (mismo día y horarios que se cruzan).
// Las citas canceladas liberan el espacio.
export function findConflict(appointments, candidate) {
  if (!candidate.fecha || !candidate.hora || FREE.includes(candidate.estado)) return null
  const start = toMin(candidate.hora)
  const end = start + Number(candidate.duracion || 60)
  return (
    appointments.find((a) => {
      if (a.id === candidate.id || FREE.includes(a.estado) || a.fecha !== candidate.fecha) return false
      const s = toMin(a.hora)
      const e = s + Number(a.duracion || 60)
      return start < e && s < end
    }) ?? null
  )
}

export const rangeLabel = (a) => `${a.hora} a ${fmtTime(toMin(a.hora) + Number(a.duracion || 60))}`
