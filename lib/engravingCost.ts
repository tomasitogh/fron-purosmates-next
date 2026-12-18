/**
 * Precio del grabado, editable desde /admin → Ajustes.
 *
 * El backend lo guarda en cada producto personalizable (`customizationCost`);
 * desde Ajustes se cambia en todos a la vez.
 */

/** Mismo tope que el backend, para frenar un error de tipeo. */
export const MAX_ENGRAVING_COST = 10_000_000;

/**
 * Lee lo que escribió el admin como precio en pesos argentinos.
 * Acepta "28000", "28.000", "$ 28.000" o "28.000,50" (el punto es separador
 * de miles, la coma de decimales). Devuelve `null` si no es un precio válido.
 */
export function parseEngravingCostInput(raw: string): number | null {
  const cleaned = raw.replace(/[$\s]/g, '').replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0 || value > MAX_ENGRAVING_COST) return null;
  return value;
}

/** "28.000" para mostrar en el campo. */
export function formatEngravingCost(value: number): string {
  return value.toLocaleString('es-AR', { maximumFractionDigits: 2 });
}
