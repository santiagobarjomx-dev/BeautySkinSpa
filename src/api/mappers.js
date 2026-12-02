const trimTime = (t) => (t ? String(t).slice(0, 5) : '')

export const patientToRow = (p) => ({
  id: p.id,
  nombre: p.nombre,
  edad: String(p.edad ?? ''),
  fecha_inicio: p.fechaInicio || null,
  telefono: p.telefono ?? '',
  emergencia: p.emergencia ?? '',
  placas_termicas: p.placasTermicas ?? '',
  email: p.email ?? '',
  notas: p.notas ?? '',
  historia: p.historia ?? [],
})

export const rowToPatient = (r) => ({
  id: r.id,
  nombre: r.nombre,
  edad: r.edad ?? '',
  fechaInicio: r.fecha_inicio ?? '',
  telefono: r.telefono ?? '',
  emergencia: r.emergencia ?? '',
  placasTermicas: r.placas_termicas ?? '',
  email: r.email ?? '',
  notas: r.notas ?? '',
  historia: r.historia ?? [],
})

export const apptToRow = (a) => ({
  id: a.id,
  patient_id: a.patientId || null,
  fecha: a.fecha,
  hora: a.hora,
  duracion: Number(a.duracion) || 60,
  estado: a.estado ?? 'programada',
  tratamiento: a.tratamiento ?? '',
  notas: a.notas ?? '',
  precio: Number(a.precio) || 0,
  pagos: a.pagos ?? [],
  reagendada: a.reagendada ?? 0,
  solicitante_nombre: a.solicitanteNombre ?? null,
  solicitante_telefono: a.solicitanteTelefono ?? null,
  origen: a.origen ?? 'manual',
})

export const rowToAppt = (r) => ({
  id: r.id,
  patientId: r.patient_id ?? '',
  fecha: r.fecha,
  hora: trimTime(r.hora),
  duracion: r.duracion,
  estado: r.estado,
  tratamiento: r.tratamiento ?? '',
  notas: r.notas ?? '',
  precio: Number(r.precio) || 0,
  pagos: r.pagos ?? [],
  reagendada: r.reagendada ?? 0,
  solicitanteNombre: r.solicitante_nombre ?? '',
  solicitanteTelefono: r.solicitante_telefono ?? '',
  origen: r.origen ?? 'manual',
})

export const settingsToRow = (s) => ({
  id: 1,
  enabled: s.enabled,
  nombre_negocio: s.nombre_negocio,
  mensaje: s.mensaje,
  whatsapp: s.whatsapp,
  zona_horaria: s.zona_horaria,
  dias_atencion: s.dias_atencion,
  hora_inicio: s.hora_inicio,
  hora_fin: s.hora_fin,
  paso_min: Number(s.paso_min),
  anticipacion_horas: Number(s.anticipacion_horas),
  dias_adelante: Number(s.dias_adelante),
  dias_bloqueados: s.dias_bloqueados,
  tratamientos: s.tratamientos,
})
