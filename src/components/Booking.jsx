import { useEffect, useMemo, useState } from 'react'
import { api } from '../api/index.js'
import logoFull from '../assets/logo-full.png'
import { DIAS, MESES, monthGrid, formatLong } from '../utils/dates.js'
import { addDaysISO, bookingError, dayOpen, nowInZone, slotsFor, toMin, minToHHMM } from '../utils/booking.js'

export default function Booking() {
  const [settings, setSettings] = useState(null)
  const [loadError, setLoadError] = useState(false)
  const [trat, setTrat] = useState(null)
  const [fecha, setFecha] = useState('')
  const [hora, setHora] = useState('')
  const [busy, setBusy] = useState([])
  const [cursor, setCursor] = useState(null)
  const [form, setForm] = useState({ nombre: '', telefono: '', notas: '', web: '' })
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(null)

  useEffect(() => {
    api.getPublicSettings().then((s) => {
      setSettings(s)
      const n = nowInZone(s.zona_horaria)
      setCursor({ y: Number(n.fecha.slice(0, 4)), m: Number(n.fecha.slice(5, 7)) - 1 })
      if (s.tratamientos.length === 1) setTrat(s.tratamientos[0])
    }).catch(() => setLoadError(true))
  }, [])

  const grid = useMemo(() => (cursor ? monthGrid(cursor.y, cursor.m) : []), [cursor])

  const loadBusy = () => {
    if (!settings || !grid.length) return
    return api.getBusySlots(grid[0].iso, grid[grid.length - 1].iso).then(setBusy).catch(() => setBusy([]))
  }
  useEffect(() => { loadBusy() }, [settings, grid]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loadError) return <Shell><div className="empty">No pudimos cargar la página. Inténtalo de nuevo en un momento.</div></Shell>
  if (!settings || !cursor) return <Shell><p className="muted center">Cargando…</p></Shell>
  if (!settings.enabled) return <Shell><div className="empty">Por ahora las reservas en línea no están disponibles. Contáctanos directamente.</div></Shell>

  const now = nowInZone(settings.zona_horaria)
  const dur = trat?.duracion ?? 60
  const slotsOf = (iso) => slotsFor(settings, iso, dur, busy, now)
  const hasFree = (iso) => slotsOf(iso).some((s) => s.estado === 'libre')
  const daySlots = fecha ? slotsOf(fecha) : []

  const move = (delta) => {
    const d = new Date(cursor.y, cursor.m + delta, 1)
    setCursor({ y: d.getFullYear(), m: d.getMonth() })
  }
  const pickTrat = (t) => { setTrat(t); setHora(''); setError('') }

  const submit = async (e) => {
    e.preventDefault()
    if (form.web) return setDone({ fecha, hora, tratamiento: trat.nombre, duracion: dur }) // trampa anti-robots
    setSending(true)
    setError('')
    try {
      const r = await api.requestAppointment({ nombre: form.nombre, telefono: form.telefono, fecha, hora, tratamiento: trat.nombre, notas: form.notas })
      setDone(r)
    } catch (err) {
      setError(bookingError(err))
      setHora('')
      loadBusy()
    } finally {
      setSending(false)
    }
  }

  if (done) {
    const wa = settings.whatsapp.replace(/\D/g, '')
    return (
      <Shell settings={settings}>
        <div className="panel done">
          <div className="check">✓</div>
          <h2>¡Solicitud enviada!</h2>
          <p><strong>{done.tratamiento}</strong><br />{formatLong(done.fecha)} · {done.hora} a {minToHHMM(toMin(done.hora) + done.duracion)}</p>
          <p className="muted">Tu cita queda <strong>pendiente de confirmación</strong>. {settings.nombre_negocio} te avisará por WhatsApp o llamada.</p>
          {wa && <a className="btn ghost" target="_blank" rel="noreferrer" href={`https://wa.me/${wa.length === 10 ? '52' + wa : wa}`}>Escribir por WhatsApp</a>}
        </div>
      </Shell>
    )
  }

  return (
    <Shell settings={settings}>
      <div className="panel step">
        <h2><i>1</i> Elige tu tratamiento</h2>
        <div className="trat-pick">
          {settings.tratamientos.map((t) => (
            <button key={t.nombre} type="button" className={`opt ${trat?.nombre === t.nombre ? 'on' : ''}`} onClick={() => pickTrat(t)}>
              <strong>{t.nombre}</strong><small>{t.duracion} min</small>
            </button>
          ))}
        </div>
      </div>

      {trat && (
        <div className="panel step">
          <h2><i>2</i> Elige el día</h2>
          <div className="cal-head">
            <button className="icon-btn" onClick={() => move(-1)} aria-label="Mes anterior">‹</button>
            <strong>{MESES[cursor.m]} {cursor.y}</strong>
            <button className="icon-btn" onClick={() => move(1)} aria-label="Mes siguiente">›</button>
          </div>
          <div className="cal-grid dow">{DIAS.map((d) => <span key={d}>{d}</span>)}</div>
          <div className="cal-grid">
            {grid.map((c) => {
              const open = c.inMonth && dayOpen(settings, c.iso, now) && hasFree(c.iso)
              return (
                <button key={c.iso} type="button" disabled={!open}
                  className={['day', !c.inMonth && 'out', c.iso === now.fecha && 'today', c.iso === fecha && 'sel', c.inMonth && !open && 'closed'].filter(Boolean).join(' ')}
                  onClick={() => { setFecha(c.iso); setHora(''); setError('') }}>
                  <span>{c.day}</span>
                </button>
              )
            })}
          </div>
          <p className="muted small legend">Los días en gris no tienen horarios disponibles.</p>
        </div>
      )}

      {trat && fecha && (
        <div className="panel step">
          <h2><i>3</i> Elige la hora</h2>
          <p className="muted">{formatLong(fecha)}</p>
          <div className="slots">
            {daySlots.map((s) => (
              <button key={s.hora} type="button" disabled={s.estado === 'ocupado'}
                className={`slot ${s.estado} ${hora === s.hora ? 'on' : ''}`}
                title={s.estado === 'ocupado' ? 'Ya se encuentra ocupado este espacio' : ''}
                onClick={() => { setHora(s.hora); setError('') }}>
                {s.hora}{s.estado === 'ocupado' && <small>Ocupado</small>}
              </button>
            ))}
          </div>
        </div>
      )}

      {trat && fecha && hora && (
        <form className="panel step form" onSubmit={submit}>
          <h2 className="full"><i>4</i> Tus datos</h2>
          <p className="full summary">{trat.nombre} · {formatLong(fecha)} · {hora} a {minToHHMM(toMin(hora) + dur)}</p>
          <label className="full">Nombre completo
            <input required minLength={3} maxLength={80} autoComplete="name" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
          </label>
          <label className="full">Teléfono (WhatsApp)
            <input required type="tel" inputMode="tel" autoComplete="tel" placeholder="10 dígitos" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} />
          </label>
          <label className="full">Comentarios (opcional)
            <textarea rows="2" maxLength={300} value={form.notas} onChange={(e) => setForm({ ...form, notas: e.target.value })} />
          </label>
          <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.web} onChange={(e) => setForm({ ...form, web: e.target.value })} />
          <div className="full"><button className="btn primary wide" disabled={sending}>{sending ? 'Enviando…' : 'Solicitar cita'}</button></div>
        </form>
      )}

      {error && <div className="busy" role="alert"><strong>{error}</strong></div>}
    </Shell>
  )
}

function Shell({ settings, children }) {
  return (
    <div className="booking">
      <header className="booking-head">
        <img src={logoFull} alt={settings?.nombre_negocio ?? 'Beauty Skin Spa'} />
        <h1>Agenda tu cita</h1>
        {settings?.mensaje && <p className="muted">{settings.mensaje}</p>}
      </header>
      {children}
      <footer className="muted small center">Tu solicitud será confirmada por {settings?.nombre_negocio ?? 'el salón'}.</footer>
    </div>
  )
}
