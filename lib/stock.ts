/**
 * Reglas públicas de stock y precio de un producto.
 *
 * Un producto activo pero sin stock sigue publicado (se ve con "Sin stock"), pero NO
 * muestra el precio: puede pasar mucho tiempo sin reponerse y el precio cargado
 * queda viejo. Cuando vuelve a tener stock, el precio aparece solo.
 *
 * Usá `getPublicPrice` en todo lugar donde un cliente pueda ver un precio
 * (tienda, ficha, favoritos, modal, datos para Google, imagen para compartir).
 * El panel de admin sigue viendo el precio real.
 */

interface StockInfo {
  variants?: { stock?: number | null }[] | null;
  totalStock?: number | null;
  stock?: number | null;
}

interface PricedProduct extends StockInfo {
  price?: number | null;
}

/**
 * Hay stock si alguna variante tiene stock. Si el producto no trae variantes, se usa
 * el stock total que calcula el backend (`totalStock`, o `stock` en datos viejos).
 */
export function productHasStock(product: StockInfo | null | undefined): boolean {
  if (!product) return false;
  const variants = product.variants ?? [];
  if (variants.length > 0) {
    return variants.some((v) => Number(v.stock ?? 0) > 0);
  }
  return Number(product.totalStock ?? product.stock ?? 0) > 0;
}

/** Precio que puede ver el público: `null` si el producto no tiene stock o no tiene precio. */
export function getPublicPrice(product: PricedProduct | null | undefined): number | null {
  if (!product || !productHasStock(product)) return null;
  const price = product.price;
  return typeof price === 'number' && Number.isFinite(price) ? price : null;
}

export function formatPrice(price: number): string {
  return `$${price.toLocaleString('es-AR')}`;
}
