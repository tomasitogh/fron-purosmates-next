/**
 * Admin → Pedidos → lápiz: editar los productos de un pedido que ya existe
 * (ej. Juan pidió un mate y después suma la bombilla al mismo pedido).
 *
 * Reusa las filas del pedido manual. Las que ya estaban en el pedido llevan
 * `orderItemId`: el backend les cambia cantidad/precio y ajusta el stock por la
 * diferencia. Las nuevas se agregan; las que se quitan devuelven su stock.
 */
import { isFreeItem, itemsTotal, itemUnitPrice, type ManualItemRow } from './manualOrderItems.ts';

export interface EditItemRow extends ManualItemRow {
  /** Id del ítem si ya estaba en el pedido. Undefined = ítem nuevo. */
  orderItemId?: number;
}

/** Lo mínimo que necesitamos de un ítem del pedido que viene del backend. */
export interface ExistingOrderItem {
  id: number;
  quantity: number;
  price: number;
  hasCustomization?: boolean;
  customName?: string;
  variantId?: number;
  variantSku?: string;
  variantAttributes?: Record<string, string>;
  variantImageUrl?: string;
  product?: { id?: number; name: string; imageUrl?: string };
}

/**
 * Un ítem que ya está en el pedido, como fila editable. Su precio guardado ya incluye
 * el grabado, así que va entero en unitPrice (sin sumar customizationCost de nuevo).
 * El stock ya se descontó al crearlo: no se avisa "a pedido" por estas unidades.
 */
export function orderItemToRow(item: ExistingOrderItem): EditItemRow {
  const attrs = Object.values(item.variantAttributes ?? {}).join(' / ');
  return {
    orderItemId: item.id,
    productId: item.product?.id,
    productName: item.customName || item.product?.name || 'Producto',
    variantId: item.variantId,
    variantName: attrs,
    variantSku: item.variantSku,
    variantStock: Number.MAX_SAFE_INTEGER,
    unitPrice: item.price ?? 0,
    quantity: Math.max(1, item.quantity || 1),
    hasCustomization: !!item.hasCustomization,
    customizationCost: 0,
    isCustomizable: false,
    imageUrl: item.variantImageUrl ?? item.product?.imageUrl,
  };
}

export interface EditItemPayload {
  orderItemId?: number;
  variantId?: number;
  customName?: string;
  quantity: number;
  hasCustomization: boolean;
  unitPrice: number;
}

export function toEditItemPayload(row: EditItemRow): EditItemPayload {
  const base = {
    quantity: row.quantity,
    hasCustomization: row.hasCustomization,
    unitPrice: itemUnitPrice(row),
  };
  if (row.orderItemId !== undefined) return { ...base, orderItemId: row.orderItemId };
  return isFreeItem(row)
    ? { ...base, customName: row.productName }
    : { ...base, variantId: row.variantId };
}

/**
 * Total que se manda al guardar: null = que el backend use la suma de los productos;
 * un número = precio puesto a mano (no se recalcula aunque cambien los productos).
 */
export function totalToSend(manualTotal: string | null): number | null {
  if (manualTotal === null || manualTotal.trim() === '') return null;
  const value = Number(manualTotal.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/** Total que se muestra: el puesto a mano si hay uno válido, si no la suma. */
export function displayTotal(rows: EditItemRow[], manualTotal: string | null): number {
  return totalToSend(manualTotal) ?? itemsTotal(rows);
}
