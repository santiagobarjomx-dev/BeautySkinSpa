export const money = (n) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(Number(n) || 0)

export const pagado = (a) => (a.pagos ?? []).reduce((s, p) => s + Number(p.monto || 0), 0)
export const precio = (a) => Number(a.precio) || 0
export const saldo = (a) => Math.max(0, precio(a) - pagado(a))

// sin-precio | pendiente | parcial | pagado
export function estadoPago(a) {
  const total = precio(a)
  const paid = pagado(a)
  if (total <= 0) return paid > 0 ? 'parcial' : 'sin-precio'
  if (paid <= 0) return 'pendiente'
  return paid >= total - 0.005 ? 'pagado' : 'parcial'
}

export const ESTADO_LABEL = {
  'sin-precio': 'Sin precio',
  pendiente: 'Sin pago',
  parcial: 'Pago parcial',
  pagado: 'Pagado',
}
