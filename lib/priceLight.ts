/**
 * Semáforo de precios de la Hoja 2 (Admin → Gastos → Precios recomendados).
 *
 * Compara el precio actual en la web con el costo real (proveedor + extras),
 * según cuánto le gana en % sobre el costo:
 * - verde ("Bien"): +100% o más (el precio es el doble del costo o más).
 * - amarillo ("Muy justo"): de +25% a menos de +100%.
 * - rojo ("Muy bajo"): menos de +25%, incluido igual o menor al costo.
 *
 * Ejemplo con costo $20.000: $20.000 y $24.900 rojo, $25.000 y $39.900 amarillo,
 * $40.000 o más verde.
 *
 * Los cortes son fijos: no dependen del margen que se elige en la hoja para los
 * precios sugeridos.
 */
export type PriceLight = 'red' | 'yellow' | 'green';

/** Desde este % de ganancia sobre el costo, el precio es verde. */
export const GREEN_FROM_PERCENT = 100;
/** Desde este % de ganancia sobre el costo (y hasta el verde), el precio es amarillo. */
export const YELLOW_FROM_PERCENT = 25;

export function getPriceLight(webPrice: number, realCost: number): PriceLight {
  if (webPrice <= realCost) return 'red';
  if (webPrice >= realCost * (1 + GREEN_FROM_PERCENT / 100)) return 'green';
  if (webPrice >= realCost * (1 + YELLOW_FROM_PERCENT / 100)) return 'yellow';
  return 'red';
}
