import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api/index.js'

// Se usa igual que useState: set(prev => nuevo). Detecta qué cambió y lo guarda en el servidor.
// Si el servidor rechaza el cambio (p. ej. empalme), recarga los datos reales y avisa.
export function useCollection(name, onError) {
  const [items, setItems] = useState([])
  const [ready, setReady] = useState(false)
  const ref = useRef([])
  const inflight = useRef(0)

  const load = useCallback(async (force = false) => {
    if (inflight.current > 0 && !force) return // no pisar cambios que se están guardando
    const data = await api.list(name)
    if (JSON.stringify(data) !== JSON.stringify(ref.current)) {
      ref.current = data
      setItems(data)
    }
    setReady(true)
  }, [name])

  useEffect(() => { load().catch(onError) }, [load]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = useCallback((updater) => {
    const prev = ref.current
    const next = typeof updater === 'function' ? updater(prev) : updater
    ref.current = next
    setItems(next)

    const before = new Map(prev.map((i) => [i.id, JSON.stringify(i)]))
    const after = new Set(next.map((i) => i.id))
    const upserts = next.filter((i) => before.get(i.id) !== JSON.stringify(i))
    const deletes = prev.filter((i) => !after.has(i.id))
    if (!upserts.length && !deletes.length) return

    inflight.current += 1
    api.sync(name, upserts, deletes)
      .catch((err) => { onError(err); return load(true).catch(() => {}) })
      .finally(() => { inflight.current -= 1 })
  }, [name, load, onError])

  return [items, set, load, ready]
}
