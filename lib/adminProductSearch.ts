/**
 * Buscador de productos del pedido manual (Admin → Pedidos → Crear pedido manual).
 *
 * - Filtra mientras se escribe: cada palabra tiene que aparecer en el nombre o en la
 *   categoría, sin importar mayúsculas ni tildes ("bombilla alpaca" encuentra
 *   "Bombilla de Alpaca Pico Loro").
 * - Agrupa y ordena: Mates, Bombillas, Yerbas, Accesorios y después el resto; dentro de cada
 *   grupo, por nombre.
 */

export interface SearchableProduct {
  id: number;
  name: string;
  category?: { description?: string | null } | null;
}

export const PRODUCT_GROUPS = ['Mates', 'Bombillas', 'Yerbas', 'Accesorios', 'Otros'] as const;
export type ProductGroup = (typeof PRODUCT_GROUPS)[number];

export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Grupo según la categoría; si no tiene categoría, según el nombre. */
export function productGroup(product: SearchableProduct): ProductGroup {
  const category = normalizeSearchText(product.category?.description ?? '');
  const name = normalizeSearchText(product.name);
  for (const source of [category, name]) {
    if (!source) continue;
    // Bombillas y accesorios primero: "Accesorios para mate" no es un mate.
    if (source.includes('bombilla')) return 'Bombillas';
    if (source.includes('accesorio')) return 'Accesorios';
    // Antes que 'mate': "Yerba Mate Playadito" es una yerba, no un mate.
    if (source.includes('yerba')) return 'Yerbas';
    if (source.includes('mate')) return 'Mates';
  }
  return 'Otros';
}

export interface ProductSearchGroup<T> {
  group: ProductGroup;
  products: T[];
}

export function searchProductsGrouped<T extends SearchableProduct>(
  products: readonly T[],
  query: string
): ProductSearchGroup<T>[] {
  const words = normalizeSearchText(query).split(/\s+/).filter(Boolean);
  const matches = products.filter((p) => {
    const haystack = normalizeSearchText(`${p.name} ${p.category?.description ?? ''}`);
    return words.every((w) => haystack.includes(w));
  });

  return PRODUCT_GROUPS.map((group) => ({
    group,
    products: matches
      .filter((p) => productGroup(p) === group)
      .sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' })),
  })).filter((g) => g.products.length > 0);
}

export interface SearchableVariant {
  id: number;
  name: string;
  stock: number;
  active: boolean;
}

export interface VariantOption<P, V> {
  product: P;
  variant: V;
}

export interface VariantSearchGroup<P, V> {
  group: ProductGroup;
  options: VariantOption<P, V>[];
}

/**
 * Igual que `searchProductsGrouped`, pero devuelve una opción por variante activa,
 * para elegir producto y variante de un solo toque. También busca por el nombre de
 * la variante: "camionero negro" muestra solo la variante Negro del Camionero.
 */
export function searchVariantOptions<
  P extends SearchableProduct & { variants?: SearchableVariant[] | null },
>(
  products: readonly P[],
  query: string
): VariantSearchGroup<P, NonNullable<P['variants']>[number]>[] {
  const words = normalizeSearchText(query).split(/\s+/).filter(Boolean);
  const matchesAll = (text: string) => {
    const haystack = normalizeSearchText(text);
    return words.every((w) => haystack.includes(w));
  };

  return PRODUCT_GROUPS.map((group) => ({
    group,
    options: products
      .filter((p) => productGroup(p) === group)
      .sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }))
      .flatMap((product) => {
        const productText = `${product.name} ${product.category?.description ?? ''}`;
        return (product.variants ?? [])
          .filter((v) => v.active)
          .filter((v) => matchesAll(`${productText} ${v.name}`))
          .map((variant) => ({ product, variant }));
      }),
  })).filter((g) => g.options.length > 0);
}
