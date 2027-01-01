import type Konva from 'konva';

/**
 * Medidas del "área para agarrar" de cada elemento del personalizador. Están en
 * píxeles de pantalla: el dedo mide lo mismo sin importar el zoom del lienzo ni
 * la escala del elemento.
 */

/** Margen extra alrededor del elemento */
export const GRAB_PADDING_PX = 14;

/**
 * Props del marco de selección: se separa del elemento hasta su área de agarre,
 * así los puntos de las esquinas no tapan los elementos finitos.
 *
 * Con `padding`, Konva acerca la manija de rotar al elemento (le resta el margen)
 * pero no acorta su línea guía: se la vuelve a ubicar en la punta de la línea.
 */
function grabFrameProps(padding: number, rotateHandleOffset: number) {
  return {
    padding,
    rotateAnchorOffset: rotateHandleOffset,
    anchorStyleFunc: (anchor: Konva.Rect) => {
      if (anchor.hasName('rotater')) anchor.y(-rotateHandleOffset);
    },
  };
}

export const GRAB_FRAME_PROPS = grabFrameProps(GRAB_PADDING_PX, 50);

/** La faja de cuero es muy baja en el celu: con el marco común, los puntos se salen del lienzo */
export const LEATHER_GRAB_FRAME_PROPS = grabFrameProps(8, 26);

/** Lado mínimo del área (44 px es el mínimo táctil que recomienda Apple) */
export const MIN_GRAB_SIZE_PX = 44;

/** Al apretar, el elemento crece hasta un 15 %, pero nunca más de 18 px */
const MAX_LIFT = 0.15;
const MAX_LIFT_PX = 18;

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Agranda la caja de un elemento hasta su área de agarre, manteniendo el centro.
 * `box` está en unidades del elemento y `scale` es cuántos px mide cada unidad.
 */
export function expandToGrabArea(box: Box, scale: number): Box {
  const pxPerUnit = Math.abs(scale) || 1;
  const grow = (side: number) =>
    Math.max(side * pxPerUnit + GRAB_PADDING_PX * 2, MIN_GRAB_SIZE_PX) / pxPerUnit;
  const width = grow(box.width);
  const height = grow(box.height);
  return {
    x: box.x + (box.width - width) / 2,
    y: box.y + (box.height - height) / 2,
    width,
    height,
  };
}

/** Escala del elemento mientras está apretado: los chicos crecen más que los grandes */
export function liftScale(box: Box, scale: number): number {
  const sidePx = Math.max(box.width, box.height) * Math.abs(scale);
  return 1 + (sidePx > 0 ? Math.min(MAX_LIFT, MAX_LIFT_PX / sidePx) : MAX_LIFT);
}
