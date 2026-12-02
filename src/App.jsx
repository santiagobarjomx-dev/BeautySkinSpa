import { useCallback, useEffect, useState } from 'react'
import { api, friendlyError } from './api/index.js'
import { useCollection } from './hooks/useCollection.js'
import Patients from './components/Patients.jsx'
import PatientDetail from './components/PatientDetail.jsx'
import Calendar from './components/Calendar.jsx'
import Payments from './components/Payments.jsx'
import Requests from './components/Requests.jsx'
import Settings from './components/Settings.jsx'
import Booking from './components/Booking.jsx'
import Login from './components/Login.jsx'
import logoFull from './assets/logo-full.png'
import logoMark from './assets/logo-mark.png'
import { DEFAULT_SETTINGS } from './utils/booking.js'

const isBookingRoute = () =>
  window.location.pathname.replace(/\/+$/, '').endsWith('/reservar') || window.location.hash === '#/reservar'

export default function App() {
  // La página que ven los pacientes no requiere sesión ni muestra el panel de Kenia
  if (isBookingRoute()) return <Booking />
  return <Admin />
}

function Admin() {
  const [session, setSession] = useState(undefined) // undefined = cargando, null = sin sesión
  useEffect(() => {
    api.getSession().then(setSession).catch(() => setSession(null))
    return api.onAuthChange(setSession)
  }, [])

  if (session === undefined) return <div className="center-page"><p className="muted">Cargando…</p></div>
  if (!session) return <Login />
  return <Workspace onSignOut={() => api.signOut()} />
}

function Workspace({ onSignOut }) {
  const [toast, setToast] = useState('')
  const notify = useCallback((msg) => { setToast(msg); setTimeout(() => setToast(''), 6000) }, [])
  const onError = useCallback((err) => notify(typeof err === 'string' ? err : friendlyError(err)), [notify])

  const [patients, setPatients, , patientsReady] = useCollection('patients', onError)
  const [appointments, setAppointments, reloadAppointments, apptsReady] = useCollection('appointments', onError)
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [settingsReady, setSettingsReady] = useState(false)

  const [tab, setTab] = useState('patients')
  const [openId, setOpenId] = useState(null)
  const [preselect, setPreselect] = useState(null)

  useEffect(() => {
    api.getSettings().then((s) => { setSettings(s); setSettingsReady(true) }).catch(() => { onError('No se pudieron cargar los ajustes.'); setSettingsReady(true) })
  }, [onError])

  // Revisa si llegaron solicitudes nuevas cada 30 s y al volver a la app
  useEffect(() => {
    const refresh = () => reloadAppointments().catch(() => {})
    const t = setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    return () => { clearInterval(t); window.removeEventListener('focus', refresh) }
  }, [reloadAppointments])

  const saveSettings = async (s) => { await api.saveSettings(s); setSettings(s) }

  const patient = patients.find((p) => p.id === openId)
  const pendingCount = appointments.filter((a) => a.estado === 'pendiente').length

  const go = (t) => { setTab(t); setOpenId(null) }
  const updatePatient = (p) => setPatients((prev) => prev.map((x) => (x.id === p.id ? p : x)))
  const updateAppointment = (a) => setAppointments((prev) => prev.map((x) => (x.id === a.id ? a : x)))
  const deletePatient = (id) => {
    setPatients((prev) => prev.filter((p) => p.id !== id))
    setAppointments((prev) => prev.filter((a) => a.patientId !== id))
    setOpenId(null)
  }

  const NAV = [
    ['patients', '☺', 'Pacientes'],
    ['calendar', '▦', 'Calendario'],
    ['requests', '✉', 'Solicitudes'],
    ['payments', '$', 'Pagos'],
    ['settings', '⚙', 'Ajustes'],
  ]

  if (!patientsReady || !apptsReady || !settingsReady) {
    return <div className="center-page"><p className="muted">Cargando tus datos…</p></div>
  }

  return (
    <div className="app">
      <aside className="nav">
        <div className="brand"><img src={logoFull} alt="Beauty Skin Spa by Kenya Shanon" /></div>
        <nav>
          {NAV.map(([key, ico, label]) => (
            <button key={key} className={tab === key ? 'active' : ''} onClick={() => go(key)}>
              <span className="ico">{ico}</span><span>{label}</span>
              {key === 'requests' && pendingCount > 0 && <b className="count">{pendingCount}</b>}
            </button>
          ))}
        </nav>
      </aside>

      <header className="topbar"><img src={logoMark} alt="" /><span>{settings.nombre_negocio}</span></header>

      <main className="content">
        {tab === 'patients' && !patient && <Patients patients={patients} setPatients={setPatients} onOpen={setOpenId} />}
        {tab === 'patients' && patient && (
          <PatientDetail
            patient={patient}
            appointments={appointments}
            onUpdateAppointment={updateAppointment}
            onUpdate={updatePatient}
            onDelete={deletePatient}
            onBack={() => setOpenId(null)}
            onSchedule={(id) => { setPreselect(id); setTab('calendar'); setOpenId(null) }}
          />
        )}
        {tab === 'calendar' && (
          <Calendar
            patients={patients}
            appointments={appointments}
            setAppointments={setAppointments}
            preselectPatient={preselect}
            clearPreselect={() => setPreselect(null)}
            onGoRequests={() => go('requests')}
          />
        )}
        {tab === 'requests' && (
          <Requests appointments={appointments} setAppointments={setAppointments}
            patients={patients} setPatients={setPatients} negocio={settings.nombre_negocio} />
        )}
        {tab === 'payments' && <Payments patients={patients} appointments={appointments} setAppointments={setAppointments} />}
        {tab === 'settings' && (
          <Settings settings={settings} onSave={saveSettings} onSignOut={onSignOut}
            patients={patients} appointments={appointments} notify={notify} />
        )}
      </main>

      {toast && <div className="toast" role="status" onClick={() => setToast('')}>{toast}</div>}
    </div>
  )
}
