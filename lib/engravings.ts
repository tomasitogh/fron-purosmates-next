/**
 * Diseños de grabado del pedido: uno por cada mate personalizado.
 *
 * En el checkout cada diseño se sube al backend (Cloudinary) y el pedido guarda
 * la lista con sus URLs, que el admin ve y descarga en Pedidos.
 */
export interface EngravingDesign {
  /** Número del diseño dentro del pedido (empieza en 1). */
  position: number;
  variantId?: number;
  /** Ej "Mate Imperial Deluxe · Negro (1 de 2)". */
  label?: string;
  /** Nombre del archivo que subió el cliente. */
  fileName?: string;
  url: string;
}

/** Nombre al descargar: grabado-pedido-123-mate-1.svg */
export function engravingDownloadName(orderId: number | string, design: EngravingDesign): string {
  const ext = engravingExtension(design.url) || 'svg';
  return `grabado-pedido-${orderId}-mate-${design.position}.${ext}`;
}

/** Archivo para subir: el que eligió el cliente, o el SVG del personalizador. */
export function engravingUploadFile(design: {
  file: File | null;
  content: string;
  fileName: string;
}): File | null {
  if (design.file) return design.file;
  if (!design.content.includes('<svg')) return null;
  const base =
    design.fileName.replace(/\.svg$/i, '').replace(/[^a-zA-Z0-9._-]+/g, '-') || 'grabado';
  return new File([design.content], `${base}.svg`, { type: 'image/svg+xml' });
}

/** Extensión del archivo subido, en minúsculas ("svg", "png", "heic"...). */
export function engravingExtension(url: string): string {
  const lastSegment = url.split(/[?#]/)[0].split('/').pop() ?? '';
  const dot = lastSegment.lastIndexOf('.');
  if (dot < 0) return '';
  return lastSegment
    .slice(dot + 1)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function isSvgEngraving(url: string): boolean {
  return engravingExtension(url) === 'svg';
}

/** Nombre del PNG para guardar o mandar: grabado-pedido-123-mate-1.png */
export function engravingPngName(orderId: number | string, design: EngravingDesign): string {
  return `grabado-pedido-${orderId}-mate-${design.position}.png`;
}

/**
 * Para fotos (PNG, JPG, HEIC...): la misma imagen convertida por Cloudinary a
 * PNG o JPG y achicada. Así el celular no baja la foto original entera y el
 * HEIC del iPhone se ve en cualquier navegador. Los SVG no se tocan: Cloudinary
 * no respeta las tipografías que trae adentro el SVG del personalizador.
 */
export function engravingRasterUrl(url: string, format: 'png' | 'jpg', maxSide: number): string {
  if (isSvgEngraving(url) || !url.includes('/image/upload/')) return url;
  return url.replace(
    '/image/upload/',
    `/image/upload/f_${format},c_limit,w_${maxSide},h_${maxSide}/`
  );
}
