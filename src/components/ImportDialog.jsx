import { useRef, useState } from 'react'
import Modal from './Modal.jsx'
import { readPatientsFile, downloadTemplate } from '../utils/excel.js'

export default function ImportDialog({ existing, onImport, onClose }) {
  const inputRef = useRef()
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleFile = async (file) => {
    if (!file) return
    setError('')
    setLoading(true)
    try {
      const rows = await readPatientsFile(file)
      const known = new Set(existing.map((p) => p.nombre.trim().toLowerCase()))
      const nuevos = rows.filter((r) => !known.has(r.nombre.toLowerCase()))
      setPreview({ nuevos, duplicados: rows.length - nuevos.length })
    } catch (e) {
      setPreview(null)
      setError(e.message || 'No se pudo leer el archivo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal title="Importar pacientes desde Excel" onClose={onClose}>
      <div className="import">
        <p className="muted">
          Sube un archivo <strong>.xlsx</strong> con una fila de encabezados. Columnas reconocidas:
          Nombre Completo, Edad, Fecha de inicio de consulta, Número, Número de caso de emergencia,
          Placas térmicas, Correo y Notas.
        </p>
        <button className="btn ghost small" onClick={downloadTemplate}>⬇ Descargar plantilla</button>

        <div
          className="dropzone"
          onClick={() => inputRef.current.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); handleFile(e.dataTransfer.files[0]) }}
        >
          <input ref={inputRef} type="file" accept=".xlsx" hidden
            onChange={(e) => handleFile(e.target.files[0])} />
          {loading ? 'Leyendo archivo…' : 'Toca aquí o arrastra tu archivo de Excel'}
        </div>

        {error && <p className="error">{error}</p>}

        {preview && (
          <div className="preview">
            <p>
              <strong>{preview.nuevos.length}</strong> paciente(s) nuevo(s) listos para importar
              {preview.duplicados > 0 && <> · {preview.duplicados} omitido(s) por nombre repetido</>}.
            </p>
            <ul>
              {preview.nuevos.slice(0, 5).map((p) => <li key={p.id}>{p.nombre}</li>)}
              {preview.nuevos.length > 5 && <li>… y {preview.nuevos.length - 5} más</li>}
            </ul>
            <div className="actions">
              <button className="btn ghost" onClick={onClose}>Cancelar</button>
              <button className="btn primary" disabled={!preview.nuevos.length}
                onClick={() => onImport(preview.nuevos)}>Importar</button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
