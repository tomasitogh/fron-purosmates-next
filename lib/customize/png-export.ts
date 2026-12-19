/**
 * Exporta un diseño del personalizador a PNG (para el cliente) y a SVG (solo
 * para el admin, que lo usa en la grabadora láser).
 *
 * Por qué PNG para el cliente: en el SVG las letras son "texto vivo" que usa
 * tipografías metidas dentro del archivo y, en la virola, texto sobre una
 * curva. La galería del celular, Archivos de iPhone y WhatsApp no saben
 * dibujar eso y muestran el diseño sin letras. El navegador sí: dibujamos el
 * SVG en un canvas y lo guardamos como imagen, con las letras ya "pintadas".
 */
import type { CustomizeDesign } from '@/components/customize/types';
import { svgToPng } from '@/lib/engravingPng';
import { generateSvgFromDesign } from './svg-generator';

export async function designToPng(design: CustomizeDesign): Promise<Blob> {
  const svg = await generateSvgFromDesign(design);
  return svgToPng(svg);
}

/** PNG y SVG del mismo diseño, listos para subir al pedido. */
export async function designToFiles(
  design: CustomizeDesign,
  baseName: string
): Promise<{ png: File; svg: File }> {
  const svgText = await generateSvgFromDesign(design);
  const pngBlob = await svgToPng(svgText);
  return {
    png: new File([pngBlob], `${baseName}.png`, { type: 'image/png' }),
    svg: new File([svgText], `${baseName}.svg`, { type: 'image/svg+xml' }),
  };
}
