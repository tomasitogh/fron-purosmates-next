/**
 * Semáforo de precios de la Hoja 2 (Admin → Gastos → Precios recomendados).
 *
 * Compara el precio actual en la web con el costo real (proveedor + extras):
 * - rojo ("Menor al costo"): el precio no cubre el costo.
 * - amarillo ("Muy justo"): cubre el costo pero gana menos de la mitad del margen
 *   elegido en la hoja (con 100% de margen, menos de +50% sobre el costo).
 * - verde ("Bien"): gana al menos la mitad del margen elegido.
 *
 * Antes el amarillo era un monto fijo ($2.000 sobre el costo): con mates de
 * $15.000-$30.000 casi cualquier precio daba verde aunque ganara muy poco.
 */
export type PriceLight = 'red' | 'yellow' | 'green';

/** Margen mínimo (en % sobre el costo) para que un precio se considere "Bien". */
export function minHealthyMarginPercent(targetMarginPercent: number): number {
  const target = Number.isFinite(targetMarginPercent) ? Math.max(0, targetMarginPercent) : 0;
  return target / 2;
}

export function getPriceLight(
  webPrice: number,
  realCost: number,
  targetMarginPercent: number
): PriceLight {
  if (webPrice < realCost) return 'red';
  const minHealthyPrice = realCost * (1 + minHealthyMarginPercent(targetMarginPercent) / 100);
  if (webPrice < minHealthyPrice) return 'yellow';
  return 'green';
}
