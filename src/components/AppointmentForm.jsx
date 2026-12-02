import { useState } from 'react'
import Modal from './Modal.jsx'
import { uid } from '../storage.js'
import { findConflict, rangeLabel } from '../utils/schedule.js'

const DURACIONES = [30, 45, 60, 90, 120]

// Sirve para crear, editar y reagendar (mode="reagendar" resalta fecha y hora)
export default function AppointmentForm({ appointment, defaults, patients, appointments, mode, onSave, onCancelAppt, onClose }) {
  const [form, setForm] = useState(
    appointment ?? { patientId: '', fecha: '', hora: '10:00', duracion: 60, tratamiento: '', notas: '', estado: 'programada', precio: '', ...defaults }
  )
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const reagendar = mode === 'reagendar'

  // Bloquea si el horario se cruza con otra cita (considera hora y duración)
  const conflict = findConflict(appointments, { ...form, id: appointment?.id })
  const conflictName = conflict && patients.find((p) => p.id === conflict.patientId)?.nombre

  const submit = (e) => {
    e.preventDefault()
    if (conflict) return
    const moved = appointment && (appointment.fecha !== form.fecha || appointment.hora !== form.hora)
    onSave({
      ...form,
      id: appointment?.id ?? uid(),
      duracion: Number(form.duracion),
      precio: Number(form.precio) || 0,
      pagos: appointment?.pagos ?? [],
      reagendada: (appointment?.reagendada ?? 0) + (moved ? 1 : 0),
    })
  }

  const title = reagendar ? 'Reagendar cita' : appointment ? 'Editar cita' : 'Nueva cita'

  return (
    <Modal title={title} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label className="full">Paciente
          <select required value={form.patientId} onChange={set('patientId')} disabled={!!appointment}>
            <option value="">Selecciona…</option>
            {[...patients].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((p) => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </select>
        </label>
        <label>Fecha
          <input type="date" required value={form.fecha} onChange={set('fecha')} autoFocus={reagendar} />
        </label>
        <label>Hora
          <input type="time" required value={form.hora} onChange={set('hora')} step="900" />
        </label>
        <label>Duración
          <select value={form.duracion} onChange={set('duracion')}>
            {DURACIONES.map((d) => <option key={d} value={d}>{d} min</option>)}
          </select>
        </label>
        <label>Tratamiento
          <input value={form.tratamiento} onChange={set('tratamiento')} placeholder="Ej. Facial hidratante" />
        </label>
        <label className="full">Precio total (MXN)
          <input type="number" min="0" step="0.01" value={form.precio} onChange={set('precio')} placeholder="0.00" />
        </label>
        <label className="full">Notas
          <textarea rows="2" value={form.notas} onChange={set('notas')} />
        </label>
        {appointment && (
          <label>Estado
            <select value={form.estado} onChange={set('estado')}>
              <option value="programada">Programada</option>
              <option value="completada">Completada</option>
              <option value="cancelada">Cancelada</option>
            </select>
          </label>
        )}
        {conflict && (
          <div className="busy full" role="alert">
            <strong>Ya se encuentra ocupado este espacio</strong>
            <span>{conflictName ?? 'Otra cita'} · {rangeLabel(conflict)}. Elige otra hora o fecha.</span>
          </div>
        )}
        <div className="actions full">
          {appointment && (
            <button type="button" className="btn ghost danger-text" onClick={onCancelAppt}>Eliminar</button>
          )}
          <button type="button" className="btn ghost" onClick={onClose}>Cerrar</button>
          <button className="btn primary" disabled={!!conflict}>{reagendar ? 'Reagendar' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  )
}
