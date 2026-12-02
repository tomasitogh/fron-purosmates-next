/**
 * Semáforo de precios de la Hoja 2 (Admin → Gastos → Precios recomendados).
 *
 * Compara el precio actual en la web con el costo real (proveedor + extras):
 * - rojo ("Igual o menor al costo"): el precio no le gana nada al costo.
 * - amarillo ("Muy justo"): le gana al costo hasta la mitad del margen elegido en
 *   la hoja, inclusive (con 100% de margen, hasta +50% sobre el costo).
 * - verde ("Bien"): le gana más de la mitad del margen elegido.
 *
 * Ejemplo con costo $20.000 y margen 100%: $20.000 rojo, $30.000 amarillo,
 * $30.100 verde.
 *
 * Antes el amarillo era un monto fijo ($2.000 sobre el costo): con mates de
 * $15.000-$30.000 casi cualquier precio daba verde aunque ganara muy poco.
 */
export type PriceLight = 'red' | 'yellow' | 'green';

/** Hasta este margen (en % sobre el costo, inclusive) un precio es "Muy justo". */
export function minHealthyMarginPercent(targetMarginPercent: number): number {
  const target = Number.isFinite(targetMarginPercent) ? Math.max(0, targetMarginPercent) : 0;
  return target / 2;
}

export function getPriceLight(
  webPrice: number,
  realCost: number,
  targetMarginPercent: number
): PriceLight {
  if (webPrice <= realCost) return 'red';
  const maxTightPrice = realCost * (1 + minHealthyMarginPercent(targetMarginPercent) / 100);
  if (webPrice <= maxTightPrice) return 'yellow';
  return 'green';
}
