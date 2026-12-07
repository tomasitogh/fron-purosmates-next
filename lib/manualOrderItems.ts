/**
 * Ítems del pedido manual (Admin → Pedidos → Crear pedido manual).
 *
 * Al elegir un producto en el buscador se suma directo al pedido con cantidad 1.
 * Si esa variante ya está (sin grabado), se le suma 1 a la cantidad. La cantidad
 * nunca supera el stock de la variante ni baja de 1.
 */

export interface ManualItemRow {
  productId: number;
  productName: string;
  variantId: number;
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

/** Suma 1 unidad de la variante elegida. */
export function addOneUnit(
  items: ManualItemRow[],
  row: Omit<ManualItemRow, 'quantity' | 'hasCustomization'>
): ItemsResult {
  if (row.variantStock <= 0) {
    return { ok: false, items, error: `${row.productName} — ${row.variantName} no tiene stock` };
  }
  const index = items.findIndex((i) => i.variantId === row.variantId && !i.hasCustomization);
  if (index === -1) {
    return { ok: true, items: [...items, { ...row, quantity: 1, hasCustomization: false }] };
  }
  return setQuantity(items, index, items[index].quantity + 1);
}

/** Cambia la cantidad de un ítem respetando el stock total de su variante. */
export function setQuantity(items: ManualItemRow[], index: number, quantity: number): ItemsResult {
  const item = items[index];
  if (!item) return { ok: true, items };
  const qty = Math.max(1, Math.floor(Number.isFinite(quantity) ? quantity : 1));
  // La misma variante puede estar dos veces (con y sin grabado): cuenta el total.
  const usedElsewhere = items
    .filter((it, i) => i !== index && it.variantId === item.variantId)
    .reduce((sum, it) => sum + it.quantity, 0);
  const available = item.variantStock - usedElsewhere;
  if (qty > available) {
    return {
      ok: false,
      items,
      error: `No podés superar el stock disponible (${item.variantStock}) de ${item.productName} — ${item.variantName}`,
    };
  }
  return { ok: true, items: items.map((it, i) => (i === index ? { ...it, quantity: qty } : it)) };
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
