import { useMemo, useState } from 'react'
import AppointmentForm from './AppointmentForm.jsx'
import PaymentModal from './PaymentModal.jsx'
import { estadoPago, ESTADO_LABEL } from '../utils/payments.js'
import { DIAS, MESES, monthGrid, todayISO, formatLong, parseISO, toISO } from '../utils/dates.js'

export default function Calendar({ patients, appointments, setAppointments, preselectPatient, clearPreselect, onGoRequests }) {
  const today = todayISO()
  const [cursor, setCursor] = useState(() => {
    const d = new Date()
    return { y: d.getFullYear(), m: d.getMonth() }
  })
  const [selected, setSelected] = useState(today)
  const [form, setForm] = useState(
    preselectPatient ? { mode: 'new', defaults: { patientId: preselectPatient, fecha: today } } : null
  )

  const [payId, setPayId] = useState(null)
  const payAppt = appointments.find((a) => a.id === payId)
  const updateAppt = (n) => setAppointments((prev) => prev.map((x) => (x.id === n.id ? n : x)))

  const nameOf = useMemo(() => Object.fromEntries(patients.map((p) => [p.id, p.nombre])), [patients])
  const byDay = useMemo(() => {
    const map = {}
    for (const a of appointments) {
      if (a.estado === 'cancelada' || a.estado === 'rechazada') continue
      ;(map[a.fecha] ||= []).push(a)
    }
    return map
  }, [appointments])

  const grid = monthGrid(cursor.y, cursor.m)
  const dayList = (appointments.filter((a) => a.fecha === selected && a.estado !== 'rechazada'))
    .sort((a, b) => a.hora.localeCompare(b.hora))

  const move = (delta) => {
    const d = new Date(cursor.y, cursor.m + delta, 1)
    setCursor({ y: d.getFullYear(), m: d.getMonth() })
  }
  const goToday = () => {
    const d = new Date()
    setCursor({ y: d.getFullYear(), m: d.getMonth() })
    setSelected(today)
  }
  const closeForm = () => { setForm(null); clearPreselect?.() }

  const save = (a) => {
    setAppointments((prev) =>
      prev.some((x) => x.id === a.id) ? prev.map((x) => (x.id === a.id ? a : x)) : [...prev, a]
    )
    setSelected(a.fecha)
    const d = parseISO(a.fecha)
    setCursor({ y: d.getFullYear(), m: d.getMonth() })
    closeForm()
  }
  const remove = (id) => {
    if (!window.confirm('¿Eliminar esta cita?')) return
    setAppointments((prev) => prev.filter((x) => x.id !== id))
    closeForm()
  }
  const quickStatus = (a, estado) =>
    setAppointments((prev) => prev.map((x) => (x.id === a.id ? { ...x, estado } : x)))

  return (
    <section>
      <div className="toolbar">
        <h1>Calendario</h1>
        <div className="toolbar-actions">
          <button className="btn primary" disabled={!patients.length}
            onClick={() => setForm({ mode: 'new', defaults: { fecha: selected } })}>+ Nueva cita</button>
        </div>
      </div>
      {!patients.length && <p className="muted">Agrega pacientes primero para poder agendar citas.</p>}

      <div className="cal-layout">
        <div className="panel cal">
          <div className="cal-head">
            <button className="icon-btn" onClick={() => move(-1)} aria-label="Mes anterior">‹</button>
            <strong>{MESES[cursor.m]} {cursor.y}</strong>
            <button className="icon-btn" onClick={() => move(1)} aria-label="Mes siguiente">›</button>
            <button className="btn ghost small" onClick={goToday}>Hoy</button>
          </div>
          <div className="cal-grid dow">{DIAS.map((d) => <span key={d}>{d}</span>)}</div>
          <div className="cal-grid">
            {grid.map((c) => {
              const n = byDay[c.iso]?.length ?? 0
              return (
                <button key={c.iso}
                  className={['day', !c.inMonth && 'out', c.iso === today && 'today', c.iso === selected && 'sel'].filter(Boolean).join(' ')}
                  onClick={() => setSelected(c.iso)}>
                  <span>{c.day}</span>
                  {n > 0 && <i className="dots">{'•'.repeat(Math.min(n, 3))}</i>}
                </button>
              )
            })}
          </div>
        </div>

        <div className="panel agenda">
          <h2>{formatLong(selected)}</h2>
          {dayList.length === 0 ? (
            <p className="muted">Sin citas este día.</p>
          ) : (
            <ul className="appts">
              {dayList.map((a) => (
                <li key={a.id} className={a.estado}>
                  <div className="time">{a.hora}<small>{a.duracion} min</small></div>
                  <div className="body">
                    <strong>{nameOf[a.patientId] ?? (a.solicitanteNombre || 'Paciente eliminado')}</strong>
                    <span className="muted">{a.tratamiento || 'Cita'}</span>
                    <span className={`badge ${a.estado}`}>{a.estado}</span>
                    {a.reagendada > 0 && <span className="badge resched">reagendada ×{a.reagendada}</span>}
                    {a.estado !== 'cancelada' && estadoPago(a) !== 'sin-precio' && (
                      <span className={`badge pay-${estadoPago(a)}`}>{ESTADO_LABEL[estadoPago(a)]}</span>
                    )}
                    <div className="row-actions">
                      {a.estado === 'pendiente' && (
                        <button className="link" onClick={onGoRequests}>Revisar solicitud</button>
                      )}
                      {a.estado !== 'cancelada' && a.estado !== 'pendiente' && (
                        <button className="link" onClick={() => setForm({ mode: 'reagendar', appointment: a })}>Reagendar</button>
                      )}
                      {a.estado === 'programada' && (
                        <>
                          <button className="link" onClick={() => quickStatus(a, 'completada')}>Completar</button>
                          <button className="link danger" onClick={() => quickStatus(a, 'cancelada')}>Cancelar</button>
                        </>
                      )}
                      {a.estado !== 'pendiente' && (
                        <>
                          <button className="link" onClick={() => setPayId(a.id)}>Pagos</button>
                          <button className="link" onClick={() => setForm({ mode: 'edit', appointment: a })}>Editar</button>
                        </>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {payAppt && (
        <PaymentModal appointment={payAppt} patientName={nameOf[payAppt.patientId] ?? 'Paciente'}
          onChange={updateAppt} onClose={() => setPayId(null)} />
      )}
      {form && (
        <AppointmentForm
          mode={form.mode}
          appointment={form.appointment}
          defaults={form.defaults}
          patients={patients}
          appointments={appointments}
          onSave={save}
          onCancelAppt={() => remove(form.appointment.id)}
          onClose={closeForm}
        />
      )}
    </section>
  )
}
