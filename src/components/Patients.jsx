import { useMemo, useState } from 'react'
import PatientForm from './PatientForm.jsx'
import ImportDialog from './ImportDialog.jsx'
import { exportPatients } from '../utils/excel.js'

export default function Patients({ patients, setPatients, onOpen }) {
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null) // null | 'new' | patient
  const [importing, setImporting] = useState(false)

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...patients]
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      .filter((p) => !q || p.nombre.toLowerCase().includes(q) || p.telefono.includes(q))
  }, [patients, query])

  const save = (p) => {
    setPatients((prev) =>
      prev.some((x) => x.id === p.id) ? prev.map((x) => (x.id === p.id ? p : x)) : [...prev, p]
    )
    setEditing(null)
  }

  return (
    <section>
      <div className="toolbar">
        <h1>Pacientes</h1>
        <div className="toolbar-actions">
          <button className="btn ghost" onClick={() => setImporting(true)}>⬆ Importar Excel</button>
          <button className="btn ghost" disabled={!patients.length}
            onClick={() => exportPatients(patients)}>⬇ Exportar</button>
          <button className="btn primary" onClick={() => setEditing('new')}>+ Nuevo paciente</button>
        </div>
      </div>

      <input className="search" type="search" placeholder="Buscar por nombre o teléfono…"
        value={query} onChange={(e) => setQuery(e.target.value)} />

      {list.length === 0 ? (
        <div className="empty">
          {patients.length === 0
            ? 'Aún no hay pacientes. Agrega uno o importa tu lista desde Excel.'
            : 'Sin resultados para tu búsqueda.'}
        </div>
      ) : (
        <ul className="cards">
          {list.map((p) => (
            <li key={p.id}>
              <button className="patient-card" onClick={() => onOpen(p.id)}>
                <span className="avatar">{p.nombre.trim()[0]?.toUpperCase()}</span>
                <span className="info">
                  <strong>{p.nombre}</strong>
                  <small>
                    {[p.edad && `${p.edad} años`, p.telefono].filter(Boolean).join(' · ') || 'Sin datos de contacto'}
                  </small>
                </span>
                <span className="chev">›</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <PatientForm patient={editing === 'new' ? null : editing} onSave={save} onClose={() => setEditing(null)} />
      )}
      {importing && (
        <ImportDialog
          existing={patients}
          onClose={() => setImporting(false)}
          onImport={(nuevos) => { setPatients((prev) => [...prev, ...nuevos]); setImporting(false) }}
        />
      )}
    </section>
  )
}
