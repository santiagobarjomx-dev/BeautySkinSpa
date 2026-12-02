import { useState } from 'react'
import { api } from '../api/index.js'
import { DEFAULT_SETTINGS } from '../utils/booking.js'
import { formatShort } from '../utils/dates.js'
import { waLink } from './Requests.jsx'

const DIAS = [['1', 'Lun'], ['2', 'Mar'], ['3', 'Mié'], ['4', 'Jue'], ['5', 'Vie'], ['6', 'Sáb'], ['0', 'Dom']]

export default function Settings({ settings, onSave, onSignOut, patients, appointments, notify }) {
  const [s, setS] = useState(settings)
  const [saved, setSaved] = useState(false)
  const [newBlocked, setNewBlocked] = useState('')
  const [copied, setCopied] = useState(false)
  const link = `${window.location.origin}/reservar`

  const set = (k, v) => { setS({ ...s, [k]: v }); setSaved(false) }
  const toggleDia = (d) => {
    const n = Number(d)
    set('dias_atencion', s.dias_atencion.includes(n) ? s.dias_atencion.filter((x) => x !== n) : [...s.dias_atencion, n].sort())
  }
  const setTrat = (i, k, v) => set('tratamientos', s.tratamientos.map((t, j) => (j === i ? { ...t, [k]: v } : t)))

  const save = async (e) => {
    e.preventDefault()
    const clean = {
      ...s,
      paso_min: Number(s.paso_min) || 30,
      anticipacion_horas: Number(s.anticipacion_horas) || 0,
      dias_adelante: Number(s.dias_adelante) || 30,
      tratamientos: s.tratamientos
        .map((t) => ({ nombre: t.nombre.trim(), duracion: Number(t.duracion) || 60 }))
        .filter((t) => t.nombre),
    }
    if (clean.hora_fin <= clean.hora_inicio) return notify('La hora de cierre debe ser después de la de apertura.')
    if (clean.enabled && clean.tratamientos.length === 0) return notify('Agrega al menos un tratamiento para abrir las reservas.')
    try {
      await onSave(clean)
      setS(clean)
      setSaved(true)
    } catch {
      notify('No se pudieron guardar los ajustes.')
    }
  }

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000) }
    catch { window.prompt('Copia este link:', link) }
  }

  const uploadLocal = async () => {
    let local = { p: [], a: [] }
    try {
      local = { p: JSON.parse(localStorage.getItem('cosm.patients') || '[]'), a: JSON.parse(localStorage.getItem('cosm.appointments') || '[]') }
    } catch { /* vacío */ }
    const isUuid = (x) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x)
    const map = {}
    const ps = local.p.map((p) => { const id = isUuid(p.id) ? p.id : crypto.randomUUID(); map[p.id] = id; return { ...p, id } })
    const as = local.a.map((a) => ({ ...a, id: isUuid(a.id) ? a.id : crypto.randomUUID(), patientId: map[a.patientId] ?? a.patientId }))
    try {
      await api.uploadLocal(ps, as)
      localStorage.removeItem('cosm.patients'); localStorage.removeItem('cosm.appointments')
      notify(`Listo: se subieron ${ps.length} pacientes y ${as.length} citas. Recarga la página.`)
    } catch {
      notify('No se pudo subir. Si hay citas empalmadas, corrígelas primero.')
    }
  }
  const hasLocal = !api.isDemo && (() => { try { return JSON.parse(localStorage.getItem('cosm.patients') || '[]').length > 0 } catch { return false } })()

  return (
    <section>
      <div className="toolbar"><h1>Ajustes de reservas</h1></div>

      {api.isDemo && (
        <div className="warn demo">
          <strong>Modo demostración.</strong> Los datos solo existen en este navegador, así que un paciente que abra el link en
          su teléfono no vería tus horarios. Conecta Supabase (guía incluida en el proyecto) para que funcione de verdad.
        </div>
      )}

      <form onSubmit={save} className="settings">
        <div className="panel">
          <label className="switch">
            <input type="checkbox" checked={s.enabled} onChange={(e) => set('enabled', e.target.checked)} />
            <span>Permitir que mis pacientes agenden desde el link</span>
          </label>
          <p className="muted small">Cada solicitud llega a la pestaña “Solicitudes” y tú decides si la aceptas. Los pacientes solo ven qué horarios están libres; nunca ven datos de otros ni pueden modificar citas.</p>
          <div className="linkbox">
            <input readOnly value={link} onFocus={(e) => e.target.select()} />
            <button type="button" className="btn ghost small" onClick={copy}>{copied ? '¡Copiado!' : 'Copiar'}</button>
            <a className="btn ghost small" target="_blank" rel="noreferrer"
              href={`https://wa.me/?text=${encodeURIComponent(`Agenda tu cita en ${s.nombre_negocio}: ${link}`)}`}>WhatsApp</a>
          </div>
        </div>

        <div className="panel form">
          <h2 className="full">Horario de atención</h2>
          <div className="full days">
            {DIAS.map(([d, label]) => (
              <button type="button" key={d} className={`chip ${s.dias_atencion.includes(Number(d)) ? 'on' : ''}`} onClick={() => toggleDia(d)}>{label}</button>
            ))}
          </div>
          <label>Abre a las<input type="time" value={s.hora_inicio} onChange={(e) => set('hora_inicio', e.target.value)} /></label>
          <label>Cierra a las<input type="time" value={s.hora_fin} onChange={(e) => set('hora_fin', e.target.value)} /></label>
          <label>Cada cuánto hay horarios
            <select value={s.paso_min} onChange={(e) => set('paso_min', e.target.value)}>
              {[15, 30, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
          </label>
          <label>Anticipación mínima (horas)
            <input type="number" min="0" value={s.anticipacion_horas} onChange={(e) => set('anticipacion_horas', e.target.value)} />
          </label>
          <label className="full">Se puede agendar hasta (días adelante)
            <input type="number" min="1" max="180" value={s.dias_adelante} onChange={(e) => set('dias_adelante', e.target.value)} />
          </label>
        </div>

        <div className="panel form">
          <h2 className="full">Días sin atención (vacaciones, festivos)</h2>
          <div className="full row">
            <input type="date" value={newBlocked} onChange={(e) => setNewBlocked(e.target.value)} />
            <button type="button" className="btn ghost small" disabled={!newBlocked || s.dias_bloqueados.includes(newBlocked)}
              onClick={() => { set('dias_bloqueados', [...s.dias_bloqueados, newBlocked].sort()); setNewBlocked('') }}>Agregar</button>
          </div>
          <div className="full chips">
            {s.dias_bloqueados.length === 0 && <span className="muted small">Ninguno.</span>}
            {s.dias_bloqueados.map((d) => (
              <button type="button" key={d} className="chip on" title="Quitar" onClick={() => set('dias_bloqueados', s.dias_bloqueados.filter((x) => x !== d))}>{formatShort(d)} ✕</button>
            ))}
          </div>
        </div>

        <div className="panel">
          <h2>Tratamientos que pueden elegir</h2>
          <ul className="trat">
            {s.tratamientos.map((t, i) => (
              <li key={i}>
                <input placeholder="Nombre (ej. Limpieza facial)" value={t.nombre} onChange={(e) => setTrat(i, 'nombre', e.target.value)} />
                <select value={t.duracion} onChange={(e) => setTrat(i, 'duracion', e.target.value)}>
                  {[30, 45, 60, 75, 90, 120].map((d) => <option key={d} value={d}>{d} min</option>)}
                </select>
                <button type="button" className="icon-btn" aria-label="Quitar" onClick={() => set('tratamientos', s.tratamientos.filter((_, j) => j !== i))}>✕</button>
              </li>
            ))}
          </ul>
          <button type="button" className="btn ghost small" onClick={() => set('tratamientos', [...s.tratamientos, { nombre: '', duracion: 60 }])}>+ Agregar tratamiento</button>
        </div>

        <div className="panel form">
          <h2 className="full">Página de reservas</h2>
          <label className="full">Nombre del negocio<input value={s.nombre_negocio} onChange={(e) => set('nombre_negocio', e.target.value)} /></label>
          <label className="full">Mensaje de bienvenida (opcional)
            <textarea rows="2" value={s.mensaje} onChange={(e) => set('mensaje', e.target.value)} placeholder="Ej. Llega 10 minutos antes y sin maquillaje." />
          </label>
          <label className="full">Tu WhatsApp (opcional, para que el paciente te escriba)
            <input type="tel" value={s.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} placeholder="4491234567" />
          </label>
        </div>

        <div className="actions sticky-actions">
          {saved && <span className="ok">Guardado ✓</span>}
          <button className="btn primary">Guardar ajustes</button>
        </div>
      </form>

      {hasLocal && (
        <div className="panel migrate">
          <strong>Hay datos guardados en este navegador.</strong>
          <p className="muted small">Si los capturaste antes de conectar Supabase, súbelos una sola vez a la nube.</p>
          <button className="btn ghost small" onClick={uploadLocal}>Subir datos a la nube</button>
        </div>
      )}

      {!api.isDemo && <div className="danger-zone"><button className="link" onClick={onSignOut}>Cerrar sesión</button></div>}
    </section>
  )
}
