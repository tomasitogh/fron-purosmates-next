/**
 * Ítems del pedido manual (Admin → Pedidos → Crear pedido manual).
 *
 * - Al elegir un producto en el buscador se suma directo al pedido con cantidad 1.
 *   Si esa variante ya está (sin grabado), se le suma 1 a la cantidad.
 * - El stock NO limita: lo que falta se hace a pedido. El backend descuenta solo el
 *   stock que hay. `unitsToOrder` dice cuántas unidades faltan para avisarlo en pantalla.
 * - Ítems libres: nombre y precio a mano, para cosas que no están publicadas
 *   (ej. "Base de cuero del criollo"). No tienen producto ni variante.
 */

export interface ManualItemRow {
  /** Sin producto ni variante = ítem libre (nombre y precio a mano). */
  productId?: number;
  productName: string;
  variantId?: number;
  variantName: string;
  variantSku?: string;
  variantStock: number;
  unitPrice: number;
  quantity: number;
  hasCustomization: boolean;
  customizationCost: number;
  isCustomizable: boolean;
  imageUrl?: string;
}

export type ItemsResult =
  { ok: true; items: ManualItemRow[] } | { ok: false; items: ManualItemRow[]; error: string };

export function isFreeItem(item: ManualItemRow): boolean {
  return item.variantId === undefined;
}

/** Suma 1 unidad de la variante elegida, tenga o no stock. */
export function addOneUnit(
  items: ManualItemRow[],
  row: Omit<ManualItemRow, 'quantity' | 'hasCustomization'>
): ManualItemRow[] {
  const index = items.findIndex(
    (i) => !isFreeItem(i) && i.variantId === row.variantId && !i.hasCustomization
  );
  if (index === -1) return [...items, { ...row, quantity: 1, hasCustomization: false }];
  return setQuantity(items, index, items[index].quantity + 1);
}

/** Agrega un ítem libre. Necesita nombre y un precio de 0 o más. */
export function addFreeItem(
  items: ManualItemRow[],
  input: { name: string; unitPrice: number; quantity?: number }
): ItemsResult {
  const name = input.name.trim();
  if (!name) return { ok: false, items, error: 'Escribí qué es (ej: Base de cuero del criollo)' };
  if (!Number.isFinite(input.unitPrice) || input.unitPrice < 0) {
    return { ok: false, items, error: 'Poné un precio válido' };
  }
  const quantity = toQuantity(input.quantity ?? 1);
  return {
    ok: true,
    items: [
      ...items,
      {
        productName: name.slice(0, 200),
        variantName: '',
        variantStock: 0,
        unitPrice: input.unitPrice,
        quantity,
        hasCustomization: false,
        customizationCost: 0,
        isCustomizable: false,
      },
    ],
  };
}

/** Cambia la cantidad de un ítem (mínimo 1, sin tope de stock). */
export function setQuantity(
  items: ManualItemRow[],
  index: number,
  quantity: number
): ManualItemRow[] {
  if (!items[index]) return items;
  const qty = toQuantity(quantity);
  return items.map((it, i) => (i === index ? { ...it, quantity: qty } : it));
}

/**
 * Cuántas unidades de este ítem no tienen stock y van a pedido. Si la misma variante
 * está dos veces (con y sin grabado), el stock lo usan primero las filas de arriba.
 */
export function unitsToOrder(items: ManualItemRow[], index: number): number {
  const item = items[index];
  if (!item || isFreeItem(item)) return 0;
  const usedBefore = items
    .slice(0, index)
    .filter((it) => !isFreeItem(it) && it.variantId === item.variantId)
    .reduce((sum, it) => sum + it.quantity, 0);
  const available = Math.max(0, item.variantStock - usedBefore);
  return Math.max(0, item.quantity - available);
}

export function setCustomization(
  items: ManualItemRow[],
  index: number,
  hasCustomization: boolean
): ManualItemRow[] {
  return items.map((it, i) =>
    i === index && it.isCustomizable ? { ...it, hasCustomization } : it
  );
}

export function itemUnitPrice(item: ManualItemRow): number {
  return item.unitPrice + (item.hasCustomization ? item.customizationCost : 0);
}

export function itemsTotal(items: ManualItemRow[]): number {
  return items.reduce((sum, it) => sum + itemUnitPrice(it) * it.quantity, 0);
}

/** Lo que se manda al backend por cada ítem. */
export function toOrderItemPayload(item: ManualItemRow): {
  variantId?: number;
  customName?: string;
  quantity: number;
  hasCustomization: boolean;
  unitPrice: number;
} {
  const base = {
    quantity: item.quantity,
    hasCustomization: item.hasCustomization,
    unitPrice: itemUnitPrice(item),
  };
  return isFreeItem(item)
    ? { ...base, customName: item.productName }
    : { ...base, variantId: item.variantId };
}

function toQuantity(quantity: number): number {
  return Math.max(1, Math.floor(Number.isFinite(quantity) ? quantity : 1));
}

export type ManualPaymentMethod = 'cash' | 'transfer' | 'mp';

/**
 * Estado de pago del pedido manual a partir de las dos preguntas del admin:
 * cómo paga y si ya pagó. Antes había dos selects que repetían las formas de
 * pago ("Pagado (Mercado Pago)" y "Mercado Pago"). El backend no distingue
 * transferencia: un pago por transferencia se guarda como PAID_CASH, igual
 * que cuando el admin lo marca a mano en Pedidos.
 */
export function manualPaymentStatus(
  method: ManualPaymentMethod,
  paid: boolean
): 'PENDING' | 'PAID_CASH' | 'PAID_MP' {
  if (!paid) return 'PENDING';
  return method === 'mp' ? 'PAID_MP' : 'PAID_CASH';
}
