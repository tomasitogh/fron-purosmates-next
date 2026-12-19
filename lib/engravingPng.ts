/**
 * Convierte el diseño de grabado de un pedido a PNG en el navegador, para
 * guardarlo en la galería del celular o mandarlo por WhatsApp.
 *
 * Por qué en el navegador y no con Cloudinary: el SVG del personalizador trae
 * las tipografías de Google adentro (base64) y Cloudinary las ignora al
 * convertirlo. El navegador sí las usa, así que el PNG sale igual a lo que vio
 * el cliente. Las fotos (PNG/JPG/HEIC) sí se piden ya convertidas a Cloudinary.
 */
import { getReceiptProxyUrl } from './receipts';
import { engravingRasterUrl, isSvgEngraving } from './engravings';

/** Lado mayor del PNG: nítido para el láser y liviano para mandar por WhatsApp. */
const PNG_MAX_SIDE = 2048;

/** Baja el archivo: directo de Cloudinary y, si falla, por el proxy del sitio. */
async function fetchEngraving(url: string): Promise<Blob> {
  try {
    const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (res.ok) return await res.blob();
  } catch {
    // seguimos al proxy
  }
  const res = await fetch(getReceiptProxyUrl(url));
  if (!res.ok) throw new Error(`No se pudo bajar el diseño (${res.status})`);
  return await res.blob();
}

function svgSize(svg: Element): { width: number; height: number } {
  const viewBox = (svg.getAttribute('viewBox') ?? '')
    .split(/[\s,]+/)
    .map(Number)
    .filter((n) => Number.isFinite(n));
  if (viewBox.length === 4 && viewBox[2] > 0 && viewBox[3] > 0) {
    return { width: viewBox[2], height: viewBox[3] };
  }
  const width = parseFloat(svg.getAttribute('width') ?? '');
  const height = parseFloat(svg.getAttribute('height') ?? '');
  if (width > 0 && height > 0) return { width, height };
  return { width: 400, height: 400 };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('El navegador no pudo leer el diseño'));
    img.src = src;
  });
}

function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo armar el PNG'))),
      'image/png'
    );
  });
}

/**
 * Dibuja un SVG en un PNG de alta resolución con fondo blanco. Lo usa el
 * personalizador (al guardar o agregar al pedido) y el admin.
 */
export async function svgToPng(svgText: string): Promise<Blob> {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const svg = doc.documentElement;
  if (svg.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) {
    throw new Error('El archivo no es un SVG válido');
  }

  const size = svgSize(svg);
  const scale = PNG_MAX_SIDE / Math.max(size.width, size.height);
  const width = Math.max(1, Math.round(size.width * scale));
  const height = Math.max(1, Math.round(size.height * scale));
  // Tamaño explícito: sin width/height algunos navegadores lo dibujan en 150px.
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  if (!svg.getAttribute('viewBox')) {
    svg.setAttribute('viewBox', `0 0 ${size.width} ${size.height}`);
  }

  const svgBlob = new Blob([new XMLSerializer().serializeToString(svg)], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const objectUrl = URL.createObjectURL(svgBlob);
  try {
    const img = await loadImage(objectUrl);
    if (typeof img.decode === 'function') await img.decode().catch(() => undefined);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('El navegador no permite dibujar el PNG');
    const paint = () => {
      // Fondo blanco: en la galería o en WhatsApp un PNG transparente con
      // trazos negros se ve todo negro en modo oscuro.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
    };
    // Safari a veces dibuja la primera vez sin las tipografías embebidas del
    // SVG: se dibuja, se espera un momento y se vuelve a dibujar.
    paint();
    await new Promise((resolve) => setTimeout(resolve, 300));
    paint();
    return await canvasToPng(canvas);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** El diseño como PNG, listo para guardar o compartir. */
export async function engravingToPng(url: string): Promise<Blob> {
  if (isSvgEngraving(url)) {
    const blob = await fetchEngraving(url);
    return svgToPng(await blob.text());
  }
  const blob = await fetchEngraving(engravingRasterUrl(url, 'png', PNG_MAX_SIDE));
  if (blob.type && !blob.type.startsWith('image/png')) {
    // El proxy o Cloudinary devolvieron otro formato: lo pasamos a PNG.
    const objectUrl = URL.createObjectURL(blob);
    try {
      const img = await loadImage(objectUrl);
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('El navegador no permite dibujar el PNG');
      ctx.drawImage(img, 0, 0);
      return await canvasToPng(canvas);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }
  return blob.type ? blob : new Blob([blob], { type: 'image/png' });
}

/** Si el celular puede compartir archivos (WhatsApp, Guardar imagen, etc.). */
export function canShareFile(file: File): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  );
}

/** Descarga un archivo que ya está en memoria. */
export function saveFile(file: File): void {
  const objectUrl = URL.createObjectURL(file);
  // iOS ignora el click si el link no está en la página.
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = file.name;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
}
