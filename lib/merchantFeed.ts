/**
 * Feed de productos para Google Merchant Center (listados gratuitos en Google Shopping).
 * Se publica en /feeds/google-merchant.xml y Merchant Center lo lee una vez por día.
 *
 * Reglas (las mismas que la web, ver lib/stock.ts):
 * - Solo productos activos, con slug y con stock: sin stock la web no muestra el precio
 *   y Google rechaza o penaliza un precio que no coincide con la página.
 * - El precio es el precio público del producto (sin el costo de grabado opcional).
 */
import { getPublicPrice } from './stock.ts';

export interface FeedProduct {
  id: number;
  name: string;
  description?: string | null;
  price?: number | null;
  slug?: string | null;
  active?: boolean | null;
  brand?: string | null;
  stock?: number | null;
  totalStock?: number | null;
  variants?: { stock?: number | null }[] | null;
  images?: { url?: string | null }[] | null;
  category?: { description?: string | null } | null;
}

export interface FeedItem {
  id: string;
  title: string;
  description: string;
  link: string;
  imageLink: string;
  additionalImageLinks: string[];
  price: string;
  productType: string | null;
  brand: string;
}

const MAX_TITLE = 150;
const MAX_DESCRIPTION = 5000;

function cleanText(text: string, max: number): string {
  const stripped = text
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped.length <= max ? stripped : stripped.slice(0, max - 1).trimEnd() + '…';
}

function absoluteUrl(url: string, baseUrl: string): string {
  return url.startsWith('http') ? url : `${baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
}

/** Convierte un producto del backend en un ítem del feed, o null si no se debe publicar. */
export function toFeedItem(product: FeedProduct, baseUrl: string): FeedItem | null {
  if (product.active === false || !product.slug || !product.name) return null;
  const price = getPublicPrice({
    price: product.price,
    stock: product.stock,
    totalStock: product.totalStock,
    variants: product.variants,
  });
  if (price === null || price <= 0) return null;
  const images = (product.images ?? [])
    .map((img) => img.url)
    .filter((u): u is string => typeof u === 'string' && u.trim() !== '')
    .map((u) => absoluteUrl(u, baseUrl));
  if (images.length === 0) return null; // Google exige imagen.
  const title = cleanText(product.name, MAX_TITLE);
  return {
    id: String(product.id),
    title,
    description: cleanText(
      product.description?.trim() || `${title} - Puros Mates`,
      MAX_DESCRIPTION
    ),
    link: `${baseUrl}/producto/${product.slug}`,
    imageLink: images[0],
    additionalImageLinks: images.slice(1, 11),
    price: `${price.toFixed(2)} ARS`,
    productType: product.category?.description?.trim() || null,
    brand: product.brand?.trim() || 'Puros Mates',
  };
}

function xml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Feed RSS 2.0 con el namespace de Google (formato que acepta Merchant Center). */
export function buildMerchantFeed(products: FeedProduct[], baseUrl: string): string {
  const items = products
    .map((p) => toFeedItem(p, baseUrl))
    .filter((i): i is FeedItem => i !== null)
    .map((i) =>
      [
        '    <item>',
        `      <g:id>${xml(i.id)}</g:id>`,
        `      <g:title>${xml(i.title)}</g:title>`,
        `      <g:description>${xml(i.description)}</g:description>`,
        `      <g:link>${xml(i.link)}</g:link>`,
        `      <g:image_link>${xml(i.imageLink)}</g:image_link>`,
        ...i.additionalImageLinks.map(
          (u) => `      <g:additional_image_link>${xml(u)}</g:additional_image_link>`
        ),
        '      <g:availability>in_stock</g:availability>',
        `      <g:price>${xml(i.price)}</g:price>`,
        '      <g:condition>new</g:condition>',
        `      <g:brand>${xml(i.brand)}</g:brand>`,
        // Productos artesanales: no tienen código de barras (GTIN) ni código de fabricante.
        '      <g:identifier_exists>no</g:identifier_exists>',
        ...(i.productType ? [`      <g:product_type>${xml(i.productType)}</g:product_type>`] : []),
        '    </item>',
      ].join('\n')
    );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    '  <channel>',
    '    <title>Puros Mates</title>',
    `    <link>${xml(baseUrl)}</link>`,
    '    <description>Mates artesanales, bombillas, yerbas y accesorios</description>',
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}
