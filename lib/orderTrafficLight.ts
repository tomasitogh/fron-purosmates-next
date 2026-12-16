// Semáforo de pedidos en /admin → Pedidos.
// Rojo = falta hacer algo, amarillo/naranja = en camino, verde = listo, gris = cancelado.

export type OrderLight = 'red' | 'yellow' | 'orange' | 'green' | 'gray';

interface OrderLike {
  status?: string;
  paymentStatus?: string;
}

/** Opciones de pago que se pueden elegir. Un "Rechazado (MP)" viejo cuenta como sin pagar. */
export const PAYMENT_OPTIONS: { key: string; label: string; light: OrderLight }[] = [
  { key: 'PENDING', label: 'Sin pagar', light: 'red' },
  { key: 'PAID_CASH', label: 'Pagado efectivo', light: 'green' },
  { key: 'PAID_MP', label: 'Pagado MP', light: 'green' },
];

export const SHIPPING_OPTIONS: { key: string; label: string; light: OrderLight }[] = [
  { key: 'PENDING', label: 'Pendiente', light: 'red' },
  { key: 'CONFIRMED', label: 'Confirmado', light: 'yellow' },
  { key: 'SHIPPED', label: 'Enviado', light: 'orange' },
  { key: 'DELIVERED', label: 'Entregado', light: 'green' },
  { key: 'CANCELLED', label: 'Cancelado', light: 'gray' },
];

export function isPaid(order: OrderLike): boolean {
  return order.paymentStatus === 'PAID_CASH' || order.paymentStatus === 'PAID_MP';
}

/** En qué opción de pago cae el pedido (los rechazados y sin dato van a "Sin pagar"). */
export function paymentKey(order: OrderLike): string {
  return isPaid(order) ? (order.paymentStatus as string) : 'PENDING';
}

export function paymentInfo(order: OrderLike): { label: string; light: OrderLight } {
  if (order.paymentStatus === 'REJECTED_MP') return { label: 'Rechazado MP', light: 'red' };
  const option = PAYMENT_OPTIONS.find((o) => o.key === paymentKey(order));
  return option ?? { label: 'Sin pagar', light: 'red' };
}

export function shippingInfo(order: OrderLike): { label: string; light: OrderLight } {
  const option = SHIPPING_OPTIONS.find((o) => o.key === order.status);
  return option ?? { label: order.status || 'Desconocido', light: 'gray' };
}

// Color de la franja de la tarjeta: resume el pedido entero.
// Si no pagó queda en rojo aunque ya se haya entregado (todavía hay que cobrar).
export function orderLight(order: OrderLike): OrderLight {
  if (order.status === 'CANCELLED') return 'gray';
  if (!isPaid(order)) return 'red';
  if (order.status === 'DELIVERED') return 'green';
  return 'yellow';
}

export interface OrderFilters {
  /** Opciones de pago marcadas (vacío = todas). */
  payment: string[];
  /** Estados de entrega marcados (vacío = todos). */
  shipping: string[];
}

export const NO_FILTERS: OrderFilters = { payment: [], shipping: [] };

/** Los dos grupos se combinan: ej. Entregado + Sin pagar = entregados que todavía deben. */
export function matchesFilters(order: OrderLike, filters: OrderFilters): boolean {
  const payOk = filters.payment.length === 0 || filters.payment.includes(paymentKey(order));
  const shipOk = filters.shipping.length === 0 || filters.shipping.includes(order.status ?? '');
  return payOk && shipOk;
}

export function toggleFilter(list: string[], key: string): string[] {
  return list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
}

/** Texto del botón "Filtro: …". */
export function filtersLabel(filters: OrderFilters): string {
  const names = [
    ...PAYMENT_OPTIONS.filter((o) => filters.payment.includes(o.key)).map((o) => o.label),
    ...SHIPPING_OPTIONS.filter((o) => filters.shipping.includes(o.key)).map((o) => o.label),
  ];
  return names.length ? names.join(' + ') : 'Todos';
}
