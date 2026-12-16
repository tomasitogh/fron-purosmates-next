/**
 * Reglas del carrito para productos personalizables (grabado).
 *
 * Una misma variante puede estar en el carrito en dos líneas: con grabado y
 * sin grabado. Si el cliente lleva varias unidades del mismo mate, elige
 * cuántas van personalizadas, y en el checkout carga un diseño por cada una.
 */

export interface CustomizableLine {
  variantId: number;
  qty: number;
  hasCustomization?: boolean;
}

/** Unidades de esa variante en el carrito, sumando con y sin grabado. */
export function variantTotalQty(items: readonly CustomizableLine[], variantId: number): number {
  return items.filter((i) => i.variantId === variantId).reduce((acc, i) => acc + i.qty, 0);
}

/** Unidades de esa variante que van con grabado. */
export function variantCustomizedQty(
  items: readonly CustomizableLine[],
  variantId: number
): number {
  return items
    .filter((i) => i.variantId === variantId && i.hasCustomization)
    .reduce((acc, i) => acc + i.qty, 0);
}

/**
 * Reparte las unidades de una variante entre la línea con grabado y la línea
 * sin grabado, sin cambiar el total. Las líneas que quedan en 0 se quitan y
 * las nuevas se ubican donde estaba la primera línea de esa variante.
 */
export function applyCustomizedQty<T extends CustomizableLine>(
  items: readonly T[],
  variantId: number,
  customizedQty: number
): T[] {
  const lines = items.filter((i) => i.variantId === variantId);
  if (lines.length === 0) return [...items];
  const total = lines.reduce((acc, i) => acc + i.qty, 0);
  const custom = Math.max(0, Math.min(total, Math.floor(customizedQty)));
  const base = lines[0];
  const customLine = lines.find((i) => i.hasCustomization) ?? base;
  const plainLine = lines.find((i) => !i.hasCustomization) ?? base;

  const replacement: T[] = [];
  if (custom > 0) replacement.push({ ...customLine, hasCustomization: true, qty: custom });
  if (total - custom > 0) {
    replacement.push({ ...plainLine, hasCustomization: false, qty: total - custom });
  }

  const firstIndex = items.findIndex((i) => i.variantId === variantId);
  const rest = items.filter((i) => i.variantId !== variantId);
  return [...rest.slice(0, firstIndex), ...replacement, ...rest.slice(firstIndex)];
}

export interface DesignSlot {
  /** Clave estable: `${variantId}-${n}` (n empieza en 1). */
  key: string;
  variantId: number;
  /** Número de este mate dentro de las unidades con grabado de la variante. */
  unit: number;
  /** Unidades con grabado de esa variante. */
  unitsOfVariant: number;
  /** Número del diseño dentro de todo el pedido (empieza en 1). */
  position: number;
}

/** Un lugar para cargar diseño por cada unidad con grabado del carrito. */
export function designSlots(items: readonly CustomizableLine[]): DesignSlot[] {
  const slots: DesignSlot[] = [];
  for (const line of items) {
    if (!line.hasCustomization) continue;
    for (let unit = 1; unit <= line.qty; unit++) {
      slots.push({
        key: `${line.variantId}-${unit}`,
        variantId: line.variantId,
        unit,
        unitsOfVariant: line.qty,
        position: slots.length + 1,
      });
    }
  }
  return slots;
}
