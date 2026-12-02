import { useMemo, useState } from 'react'
import PaymentModal from './PaymentModal.jsx'
import { formatShort, todayISO } from '../utils/dates.js'
import { money, pagado, saldo, precio, estadoPago, ESTADO_LABEL } from '../utils/payments.js'

const FILTERS = [['todos', 'Todos'], ['pendientes', 'Por cobrar'], ['pagados', 'Pagados']]

export default function Payments({ patients, appointments, setAppointments }) {
  const [filter, setFilter] = useState('todos')
  const [openId, setOpenId] = useState(null)

  const nameOf = useMemo(() => Object.fromEntries(patients.map((p) => [p.id, p.nombre])), [patients])
  const month = todayISO().slice(0, 7)

  // Citas con precio o con pagos (las canceladas solo si recibieron dinero)
  const rows = useMemo(
    () =>
      appointments
        .filter((a) => (a.estado !== 'cancelada' && precio(a) > 0) || pagado(a) > 0)
        .sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora)),
    [appointments]
  )

  const porCobrar = rows.filter((a) => a.estado !== 'cancelada').reduce((s, a) => s + saldo(a), 0)
  const cobradoMes = appointments
    .flatMap((a) => a.pagos ?? [])
    .filter((p) => p.fecha?.startsWith(month))
    .reduce((s, p) => s + Number(p.monto), 0)

  const shown = rows.filter((a) => {
    const e = estadoPago(a)
    if (filter === 'pendientes') return a.estado !== 'cancelada' && saldo(a) > 0
    if (filter === 'pagados') return e === 'pagado'
    return true
  })

  const current = appointments.find((a) => a.id === openId)
  const update = (next) => setAppointments((prev) => prev.map((x) => (x.id === next.id ? next : x)))

  return (
    <section>
      <div className="toolbar"><h1>Pagos</h1></div>

      <div className="stats">
        <div className="panel stat"><small>Cobrado este mes</small><strong>{money(cobradoMes)}</strong></div>
        <div className="panel stat"><small>Por cobrar</small><strong>{money(porCobrar)}</strong></div>
      </div>

      <div className="chips">
        {FILTERS.map(([k, label]) => (
          <button key={k} className={`chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{label}</button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="empty">
          {rows.length === 0
            ? 'Aún no hay pagos. Define el precio al agendar una cita y registra los pagos aquí.'
            : 'No hay citas en este filtro.'}
        </div>
      ) : (
        <ul className="cards pay-list">
          {shown.map((a) => {
            const e = estadoPago(a)
            return (
              <li key={a.id}>
                <button className="patient-card pay-card" onClick={() => setOpenId(a.id)}>
                  <span className="info">
                    <strong>{nameOf[a.patientId] ?? 'Paciente eliminado'}</strong>
                    <small>{formatShort(a.fecha)} · {a.tratamiento || 'Cita'}{a.estado === 'cancelada' ? ' · cancelada' : ''}</small>
                    <small>Pagado {money(pagado(a))} de {money(precio(a))}</small>
                  </span>
                  <span className="pay-right">
                    <span className={`badge pay-${e}`}>{ESTADO_LABEL[e]}</span>
                    {a.estado !== 'cancelada' && saldo(a) > 0 && <b>{money(saldo(a))}</b>}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {current && (
        <PaymentModal appointment={current} patientName={nameOf[current.patientId] ?? 'Paciente'}
          onChange={update} onClose={() => setOpenId(null)} />
      )}
    </section>
  )
}
