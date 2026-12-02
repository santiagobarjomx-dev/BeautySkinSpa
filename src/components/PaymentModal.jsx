import { useState } from 'react'
import Modal from './Modal.jsx'
import { uid } from '../storage.js'
import { todayISO, formatShort } from '../utils/dates.js'
import { money, pagado, precio, saldo, estadoPago, ESTADO_LABEL } from '../utils/payments.js'

const METODOS = ['Efectivo', 'Transferencia', 'Tarjeta']

export default function PaymentModal({ appointment, patientName, onChange, onClose }) {
  const [appt, setAppt] = useState(appointment)
  const [monto, setMonto] = useState('')
  const [metodo, setMetodo] = useState('Efectivo')
  const [fecha, setFecha] = useState(todayISO())
  const [error, setError] = useState('')

  const update = (next) => { setAppt(next); onChange(next) }
  const pagos = appt.pagos ?? []
  const total = precio(appt)
  const restante = saldo(appt)

  const setPrecio = (e) => update({ ...appt, precio: e.target.value })

  const add = (e) => {
    e.preventDefault()
    const value = Number(monto)
    if (!(value > 0)) return setError('Escribe un monto mayor a 0.')
    if (total > 0 && value > restante + 0.005)
      return setError(`El monto excede el saldo pendiente (${money(restante)}).`)

    let concepto = 'Pago'
    if (total > 0) {
      if (pagos.length === 0) concepto = value >= total - 0.005 ? 'Pago completo' : 'Anticipo'
      else concepto = value >= restante - 0.005 ? 'Liquidación' : 'Abono'
    }
    update({ ...appt, pagos: [...pagos, { id: uid(), fecha, monto: value, metodo, concepto }] })
    setMonto('')
    setError('')
  }

  const remove = (id) =>
    window.confirm('¿Eliminar este pago?') && update({ ...appt, pagos: pagos.filter((p) => p.id !== id) })

  const estado = estadoPago(appt)

  return (
    <Modal title="Pagos de la cita" onClose={onClose}>
      <p className="muted pay-sub">
        {patientName} · {formatShort(appt.fecha)} {appt.hora}{appt.tratamiento ? ` · ${appt.tratamiento}` : ''}
      </p>

      <div className="form">
        <label className="full">Precio total (MXN)
          <input type="number" min="0" step="0.01" value={appt.precio ?? ''} onChange={setPrecio} placeholder="0.00" />
        </label>
      </div>

      <div className="pay-summary">
        <div><small>Total</small><strong>{money(total)}</strong></div>
        <div><small>Pagado</small><strong>{money(pagado(appt))}</strong></div>
        <div><small>Saldo</small><strong>{money(restante)}</strong></div>
        <span className={`badge pay-${estado}`}>{ESTADO_LABEL[estado]}</span>
      </div>

      {total > 0 && restante > 0 && (
        <div className="quick">
          {pagos.length === 0 && (
            <button type="button" className="btn ghost small" onClick={() => setMonto(String(+(total / 2).toFixed(2)))}>
              Anticipo 50% ({money(total / 2)})
            </button>
          )}
          <button type="button" className="btn ghost small" onClick={() => setMonto(String(+restante.toFixed(2)))}>
            {pagos.length === 0 ? 'Pago completo' : 'Pagar saldo'} ({money(restante)})
          </button>
        </div>
      )}

      <form className="form" onSubmit={add}>
        <label>Monto
          <input type="number" min="0" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder="0.00" />
        </label>
        <label>Método
          <select value={metodo} onChange={(e) => setMetodo(e.target.value)}>
            {METODOS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </label>
        <label className="full">Fecha del pago
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </label>
        {error && <p className="error full">{error}</p>}
        <div className="actions full"><button className="btn primary">Registrar pago</button></div>
      </form>

      <h3 className="pay-title">Historial de pagos</h3>
      {pagos.length === 0 ? (
        <p className="muted">Aún no hay pagos registrados.</p>
      ) : (
        <ul className="plain">
          {pagos.map((p) => (
            <li key={p.id}>
              <span><strong>{money(p.monto)}</strong> · {p.concepto}</span>
              <span className="muted">{formatShort(p.fecha)} · {p.metodo}</span>
              <button className="link danger push" onClick={() => remove(p.id)}>Eliminar</button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
