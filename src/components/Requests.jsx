import { useMemo, useState } from 'react'
import Modal from './Modal.jsx'
import { formatLong } from '../utils/dates.js'
import { rangeLabel } from '../utils/schedule.js'
import { uid } from '../storage.js'
import { todayISO } from '../utils/dates.js'

const digits = (s) => String(s ?? '').replace(/\D/g, '')
export const waLink = (tel, text) => {
  const d = digits(tel)
  const full = d.length === 10 ? `52${d}` : d
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`
}

export default function Requests({ appointments, setAppointments, patients, setPatients, negocio }) {
  const [action, setAction] = useState(null) // { type: 'accept' | 'reject', appt, done? }

  const pending = useMemo(
    () => appointments.filter((a) => a.estado === 'pendiente').sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora)),
    [appointments]
  )

  return (
    <section>
      <div className="toolbar"><h1>Solicitudes</h1></div>
      <p className="muted">Citas que tus pacientes pidieron desde el link. Mientras esperan respuesta, el horario queda apartado.</p>

      {pending.length === 0 ? (
        <div className="empty">No hay solicitudes pendientes.</div>
      ) : (
        <ul className="cards req-list">
          {pending.map((a) => (
            <li key={a.id} className="panel req">
              <div className="req-head">
                <strong>{a.solicitanteNombre}</strong>
                <span className="badge pendiente">pendiente</span>
              </div>
              <p className="req-when">{formatLong(a.fecha)} · {rangeLabel(a)}</p>
              <p className="muted">{a.tratamiento || 'Cita'} · <a href={`tel:${a.solicitanteTelefono}`}>{a.solicitanteTelefono}</a></p>
              {a.notas && <p className="req-notes">“{a.notas}”</p>}
              <div className="actions">
                <button className="btn ghost danger-text" onClick={() => setAction({ type: 'reject', appt: a })}>Rechazar</button>
                <button className="btn primary" onClick={() => setAction({ type: 'accept', appt: a })}>Aceptar</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {action?.type === 'accept' && (
        <AcceptModal appt={action.appt} patients={patients} negocio={negocio}
          onClose={() => setAction(null)}
          onConfirm={({ patientId, newPatient, precio }) => {
            if (newPatient) setPatients((prev) => [...prev, newPatient])
            setAppointments((prev) => prev.map((x) => x.id === action.appt.id
              ? { ...x, patientId, estado: 'programada', precio: Number(precio) || 0 } : x))
          }} />
      )}
      {action?.type === 'reject' && (
        <RejectModal appt={action.appt} negocio={negocio} onClose={() => setAction(null)}
          onConfirm={() => setAppointments((prev) => prev.map((x) => (x.id === action.appt.id ? { ...x, estado: 'rechazada' } : x)))} />
      )}
    </section>
  )
}

function AcceptModal({ appt, patients, negocio, onConfirm, onClose }) {
  const tel10 = digits(appt.solicitanteTelefono).slice(-10)
  const match = patients.find((p) => digits(p.telefono).slice(-10) === tel10 && tel10.length === 10) ??
    patients.find((p) => p.nombre.trim().toLowerCase() === appt.solicitanteNombre.trim().toLowerCase())
  const [mode, setMode] = useState(match ? 'existing' : 'new')
  const [patientId, setPatientId] = useState(match?.id ?? '')
  const [precio, setPrecio] = useState('')
  const [done, setDone] = useState(false)

  const confirm = () => {
    if (mode === 'existing') {
      if (!patientId) return
      onConfirm({ patientId, precio })
    } else {
      const p = { id: uid(), nombre: appt.solicitanteNombre, edad: '', fechaInicio: todayISO(), telefono: appt.solicitanteTelefono,
        emergencia: '', placasTermicas: '', email: '', notas: '', historia: [] }
      onConfirm({ patientId: p.id, newPatient: p, precio })
    }
    setDone(true)
  }

  const msg = `Hola ${appt.solicitanteNombre.split(' ')[0]}, tu cita en ${negocio} quedó confirmada para el ${formatLong(appt.fecha)} a las ${appt.hora}. ¡Te esperamos!`

  if (done) {
    return (
      <Modal title="Cita confirmada" onClose={onClose}>
        <p>La cita ya está en tu calendario. Avísale a {appt.solicitanteNombre} para que sepa que quedó confirmada.</p>
        <div className="actions">
          <button className="btn ghost" onClick={onClose}>Cerrar</button>
          <a className="btn primary" href={waLink(appt.solicitanteTelefono, msg)} target="_blank" rel="noreferrer">Avisar por WhatsApp</a>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title="Aceptar solicitud" onClose={onClose}>
      <p className="muted">{appt.solicitanteNombre} · {formatLong(appt.fecha)} · {rangeLabel(appt)}</p>
      <div className="form">
        <label className="full">¿Quién es el paciente?
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="new">Paciente nuevo (crear con estos datos)</option>
            <option value="existing">Ya es paciente</option>
          </select>
        </label>
        {mode === 'existing' && (
          <label className="full">Paciente
            <select value={patientId} onChange={(e) => setPatientId(e.target.value)}>
              <option value="">Selecciona…</option>
              {[...patients].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </label>
        )}
        <label className="full">Precio total (opcional)
          <input type="number" min="0" step="0.01" value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder="0.00" />
        </label>
        <div className="actions full">
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={mode === 'existing' && !patientId} onClick={confirm}>Confirmar cita</button>
        </div>
      </div>
    </Modal>
  )
}

function RejectModal({ appt, negocio, onConfirm, onClose }) {
  const [done, setDone] = useState(false)
  const msg = `Hola ${appt.solicitanteNombre.split(' ')[0]}, gracias por tu solicitud en ${negocio}. Por el momento no podemos atenderte el ${formatLong(appt.fecha)} a las ${appt.hora}. ¿Te acomoda otro horario?`

  if (done) {
    return (
      <Modal title="Solicitud rechazada" onClose={onClose}>
        <p>El horario quedó libre otra vez. Si quieres, ofrécele otra opción a {appt.solicitanteNombre}.</p>
        <div className="actions">
          <button className="btn ghost" onClick={onClose}>Cerrar</button>
          <a className="btn primary" href={waLink(appt.solicitanteTelefono, msg)} target="_blank" rel="noreferrer">Avisar por WhatsApp</a>
        </div>
      </Modal>
    )
  }
  return (
    <Modal title="Rechazar solicitud" onClose={onClose}>
      <p>¿Rechazar la solicitud de {appt.solicitanteNombre} para el {formatLong(appt.fecha)} a las {appt.hora}? El horario se libera.</p>
      <div className="actions">
        <button className="btn ghost" onClick={onClose}>Cancelar</button>
        <button className="btn danger-btn" onClick={() => { onConfirm(); setDone(true) }}>Rechazar</button>
      </div>
    </Modal>
  )
}
