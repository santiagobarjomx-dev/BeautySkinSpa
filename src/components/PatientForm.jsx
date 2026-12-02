import { useState } from 'react'
import Modal from './Modal.jsx'
import { todayISO } from '../utils/dates.js'
import { uid } from '../storage.js'

const EMPTY = {
  nombre: '', edad: '', fechaInicio: todayISO(), telefono: '',
  emergencia: '', placasTermicas: '', email: '', notas: '',
}

export default function PatientForm({ patient, onSave, onClose }) {
  const [form, setForm] = useState(patient ?? EMPTY)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = (e) => {
    e.preventDefault()
    onSave({ ...form, id: patient?.id ?? uid(), historia: patient?.historia ?? [] })
  }

  return (
    <Modal title={patient ? 'Editar paciente' : 'Nuevo paciente'} onClose={onClose}>
      <form onSubmit={submit} className="form">
        <label className="full">Nombre completo
          <input required value={form.nombre} onChange={set('nombre')} autoFocus />
        </label>
        <label>Edad
          <input type="number" min="0" max="120" value={form.edad} onChange={set('edad')} />
        </label>
        <label>Fecha de inicio de consulta
          <input type="date" value={form.fechaInicio} onChange={set('fechaInicio')} />
        </label>
        <label>Número
          <input type="tel" value={form.telefono} onChange={set('telefono')} />
        </label>
        <label>Número de caso de emergencia
          <input type="tel" value={form.emergencia} onChange={set('emergencia')} />
        </label>
        <label>Placas térmicas
          <input value={form.placasTermicas} onChange={set('placasTermicas')} placeholder="Sí / No / detalles" />
        </label>
        <label>Correo
          <input type="email" value={form.email} onChange={set('email')} />
        </label>
        <label className="full">Notas generales
          <textarea rows="3" value={form.notas} onChange={set('notas')} />
        </label>
        <div className="actions full">
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary">Guardar</button>
        </div>
      </form>
    </Modal>
  )
}
