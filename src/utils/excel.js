import readXlsxFile from 'read-excel-file'
import writeXlsxFile from 'write-excel-file'
import { normalizeDate } from './dates.js'
import { uid } from '../storage.js'

// Encabezados reconocidos (se comparan sin acentos ni mayúsculas)
const ALIASES = {
  nombre: ['nombre completo', 'nombre', 'paciente', 'nombre del paciente'],
  edad: ['edad'],
  fechaInicio: ['fecha de inicio de consulta', 'fecha de inicio', 'fecha inicio', 'inicio de consulta', 'fecha'],
  telefono: ['numero', 'telefono', 'celular', 'tel', 'whatsapp'],
  emergencia: ['numero de caso de emergencia', 'numero de emergencia', 'contacto de emergencia', 'emergencia'],
  placasTermicas: ['placas termicas', 'placas'],
  email: ['correo', 'email', 'correo electronico'],
  notas: ['notas', 'observaciones', 'comentarios'],
}

const clean = (s) =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()

export async function readPatientsFile(file) {
  const rows = await readXlsxFile(file)
  if (rows.length < 2) throw new Error('El archivo no tiene filas de datos.')

  const headers = rows[0].map(clean)
  const col = {}
  for (const [field, names] of Object.entries(ALIASES)) {
    const idx = headers.findIndex((h) => names.includes(h))
    if (idx >= 0) col[field] = idx
  }
  if (col.nombre === undefined)
    throw new Error('No encontré la columna "Nombre Completo" en la primera fila.')

  const get = (row, f) => (col[f] === undefined ? '' : row[col[f]] ?? '')

  return rows
    .slice(1)
    .filter((r) => String(get(r, 'nombre')).trim())
    .map((r) => ({
      id: uid(),
      nombre: String(get(r, 'nombre')).trim(),
      edad: get(r, 'edad') === '' ? '' : String(get(r, 'edad')),
      fechaInicio: normalizeDate(get(r, 'fechaInicio')),
      telefono: String(get(r, 'telefono')).trim(),
      emergencia: String(get(r, 'emergencia')).trim(),
      placasTermicas: String(get(r, 'placasTermicas')).trim(),
      email: String(get(r, 'email')).trim(),
      notas: String(get(r, 'notas')).trim(),
      historia: [],
    }))
}

const HEADERS = [
  'Nombre Completo',
  'Edad',
  'Fecha de inicio de consulta',
  'Número',
  'Número de caso de emergencia',
  'Placas térmicas',
  'Correo',
  'Notas',
]

const cell = (value) => ({ value: value ?? '', type: String })

export async function downloadTemplate() {
  const header = HEADERS.map((h) => ({ value: h, type: String, fontWeight: 'bold' }))
  const example = [
    'María López Hernández', '34', '15/01/2026', '4491234567', '4497654321',
    'Sí', 'maria@correo.com', 'Piel sensible',
  ].map(cell)
  await writeXlsxFile([header, example], {
    fileName: 'plantilla-pacientes.xlsx',
    columns: HEADERS.map(() => ({ width: 26 })),
  })
}

export async function exportPatients(patients) {
  const header = HEADERS.map((h) => ({ value: h, type: String, fontWeight: 'bold' }))
  const rows = patients.map((p) =>
    [p.nombre, p.edad, p.fechaInicio, p.telefono, p.emergencia, p.placasTermicas, p.email, p.notas].map(cell)
  )
  await writeXlsxFile([header, ...rows], {
    fileName: 'pacientes.xlsx',
    columns: HEADERS.map(() => ({ width: 26 })),
  })
}
