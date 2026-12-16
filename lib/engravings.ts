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
  const lastSegment = design.url.split(/[?#]/)[0].split('/').pop() ?? '';
  const dot = lastSegment.lastIndexOf('.');
  const ext =
    (dot >= 0
      ? lastSegment
          .slice(dot + 1)
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '')
      : '') || 'svg';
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
