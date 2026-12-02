import { useState } from 'react'
import PatientForm from './PatientForm.jsx'
import Modal from './Modal.jsx'
import PaymentModal from './PaymentModal.jsx'
import { money, saldo, estadoPago, ESTADO_LABEL } from '../utils/payments.js'
import { formatLong, formatShort, todayISO } from '../utils/dates.js'
import { uid } from '../storage.js'

const EMPTY_ENTRY = { fecha: todayISO(), tratamiento: '', productos: '', observaciones: '', placasTermicas: '' }

function EntryForm({ entry, onSave, onClose }) {
  const [form, setForm] = useState(entry ?? EMPTY_ENTRY)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  return (
    <Modal title={entry ? 'Editar sesión' : 'Nueva sesión'} onClose={onClose}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); onSave({ ...form, id: entry?.id ?? uid() }) }}>
        <label>Fecha
          <input type="date" required value={form.fecha} onChange={set('fecha')} />
        </label>
        <label>Tratamiento
          <input required value={form.tratamiento} onChange={set('tratamiento')} placeholder="Ej. Limpieza facial profunda" />
        </label>
        <label className="full">Productos utilizados
          <input value={form.productos} onChange={set('productos')} />
        </label>
        <label className="full">Placas térmicas
          <input value={form.placasTermicas} onChange={set('placasTermicas')} placeholder="Ej. 3 placas, 10 min" />
        </label>
        <label className="full">Observaciones
          <textarea rows="4" value={form.observaciones} onChange={set('observaciones')} />
        </label>
        <div className="actions full">
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary">Guardar</button>
        </div>
      </form>
    </Modal>
  )
}

export default function PatientDetail({ patient, appointments, onUpdate, onUpdateAppointment, onDelete, onBack, onSchedule }) {
  const [editing, setEditing] = useState(false)
  const [entry, setEntry] = useState(null) // null | 'new' | entry
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [payId, setPayId] = useState(null)

  const historia = [...(patient.historia ?? [])].sort((a, b) => b.fecha.localeCompare(a.fecha))
  const citas = appointments
    .filter((a) => a.patientId === patient.id && a.estado !== 'cancelada')
    .sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora))

  const debt = citas.filter((c) => c.estado !== 'cancelada').reduce((t, c) => t + saldo(c), 0)
  const payAppt = appointments.find((a) => a.id === payId)

  const saveEntry = (e) => {
    const exists = patient.historia.some((x) => x.id === e.id)
    onUpdate({
      ...patient,
      historia: exists ? patient.historia.map((x) => (x.id === e.id ? e : x)) : [...patient.historia, e],
    })
    setEntry(null)
  }
  const removeEntry = (id) =>
    window.confirm('¿Eliminar esta sesión de la historia clínica?') &&
    onUpdate({ ...patient, historia: patient.historia.filter((x) => x.id !== id) })

  const data = [
    ['Edad', patient.edad && `${patient.edad} años`],
    ['Inicio de consulta', formatLong(patient.fechaInicio)],
    ['Número', patient.telefono],
    ['Caso de emergencia', patient.emergencia],
    ['Placas térmicas', patient.placasTermicas],
    ['Correo', patient.email],
  ]

  return (
    <section>
      <button className="link" onClick={onBack}>‹ Pacientes</button>
      <div className="toolbar">
        <h1>{patient.nombre}</h1>
        <div className="toolbar-actions">
          <button className="btn ghost" onClick={() => setEditing(true)}>Editar</button>
          <button className="btn primary" onClick={() => onSchedule(patient.id)}>📅 Agendar cita</button>
        </div>
      </div>

      <div className="panel">
        <dl className="data">
          {data.map(([k, v]) => (
            <div key={k}><dt>{k}</dt><dd>{v || '—'}</dd></div>
          ))}
        </dl>
        {patient.notas && <p className="notes">{patient.notas}</p>}
      </div>

      <div className="toolbar sub">
        <h2>Historia clínica</h2>
        <button className="btn primary small" onClick={() => setEntry('new')}>+ Nueva sesión</button>
      </div>

      {historia.length === 0 ? (
        <div className="empty">Sin sesiones registradas todavía.</div>
      ) : (
        <ol className="timeline">
          {historia.map((h) => (
            <li key={h.id}>
              <div className="dot" />
              <div className="entry">
                <div className="entry-head">
                  <strong>{h.tratamiento}</strong>
                  <span className="muted">{formatShort(h.fecha)}</span>
                </div>
                {h.productos && <p><span className="tag">Productos</span> {h.productos}</p>}
                {h.placasTermicas && <p><span className="tag">Placas térmicas</span> {h.placasTermicas}</p>}
                {h.observaciones && <p>{h.observaciones}</p>}
                <div className="entry-actions">
                  <button className="link" onClick={() => setEntry(h)}>Editar</button>
                  <button className="link danger" onClick={() => removeEntry(h.id)}>Eliminar</button>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="toolbar sub">
        <h2>Citas y pagos</h2>
        {debt > 0 && <span className="badge pay-pendiente">Saldo pendiente {money(debt)}</span>}
      </div>
      {citas.length === 0 ? (
        <div className="empty">Sin citas agendadas.</div>
      ) : (
        <ul className="plain">
          {citas.map((c) => (
            <li key={c.id}>
              <span>{formatShort(c.fecha)} · {c.hora} — {c.tratamiento || 'Cita'}</span>
              <span className={`badge ${c.estado}`}>{c.estado}</span>
              {estadoPago(c) !== 'sin-precio' && (
                <span className={`badge pay-${estadoPago(c)}`}>{ESTADO_LABEL[estadoPago(c)]}</span>
              )}
              <button className="link" onClick={() => setPayId(c.id)}>Pagos</button>
            </li>
          ))}
        </ul>
      )}

      <div className="danger-zone">
        <button className="link danger" onClick={() => setConfirmDelete(true)}>Eliminar paciente</button>
      </div>

      {payAppt && (
        <PaymentModal appointment={payAppt} patientName={patient.nombre}
          onChange={onUpdateAppointment} onClose={() => setPayId(null)} />
      )}
      {editing && (
        <PatientForm patient={patient} onClose={() => setEditing(false)}
          onSave={(p) => { onUpdate(p); setEditing(false) }} />
      )}
      {entry && (
        <EntryForm entry={entry === 'new' ? null : entry} onSave={saveEntry} onClose={() => setEntry(null)} />
      )}
      {confirmDelete && (
        <Modal title="Eliminar paciente" onClose={() => setConfirmDelete(false)}>
          <p>Se borrarán también su historia clínica y sus citas. Esta acción no se puede deshacer.</p>
          <div className="actions">
            <button className="btn ghost" onClick={() => setConfirmDelete(false)}>Cancelar</button>
            <button className="btn danger-btn" onClick={() => onDelete(patient.id)}>Eliminar</button>
          </div>
        </Modal>
      )}
    </section>
  )
}
