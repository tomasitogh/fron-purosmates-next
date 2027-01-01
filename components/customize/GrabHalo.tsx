import { useEffect, useRef } from 'react';
import { Shape } from 'react-konva';
import Konva from 'konva';
import type { Context } from 'konva/lib/Context';
import type { KonvaEventObject } from 'konva/lib/Node';
import { type Box, expandToGrabArea, liftScale } from '@/lib/customize/grab-area';

const LIFT_MS = 220;
const DROP_MS = 160;

/** Medir un Path vectorizado es caro: se recuerda la caja mientras no cambie el dibujo */
const pathBoxes = new WeakMap<Konva.Path, { data: string; box: Box }>();

function elementBox(shape: Konva.Shape): Box {
  if (!(shape instanceof Konva.Path)) return shape.getSelfRect();
  const data = shape.data();
  const cached = pathBoxes.get(shape);
  if (cached?.data === data) return cached.box;
  const box = shape.getSelfRect();
  pathBoxes.set(shape, { data, box });
  return box;
}

/** Centro visual del elemento en sus propias coordenadas (en el texto curvo, sobre la curva) */
function elementCenter(shape: Konva.Shape): { x: number; y: number } {
  if (shape instanceof Konva.TextPath) {
    const middle = shape.glyphInfo[Math.floor(shape.glyphInfo.length / 2)];
    if (middle) return { x: middle.p0.x, y: middle.p0.y };
  }
  const box = elementBox(shape);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Pinta la silueta de un elemento, con o sin el margen de agarre: una banda curva
 * para el texto de la virola, una caja para el resto.
 */
function paintArea(ctx: Context, shape: Konva.Shape, color: string, withMargin: boolean) {
  const scale = shape.getAbsoluteScale().x;
  const area = (box: Box) => (withMargin ? expandToGrabArea(box, scale) : box);
  ctx.beginPath();

  if (shape instanceof Konva.TextPath) {
    const first = shape.glyphInfo[0];
    if (!first) return;
    ctx.moveTo(first.p0.x, first.p0.y);
    shape.glyphInfo.forEach(({ p1 }) => ctx.lineTo(p1.x, p1.y));
    ctx.setAttr('lineWidth', area({ x: 0, y: 0, width: 0, height: shape.fontSize() }).height);
    ctx.setAttr('lineCap', withMargin ? 'round' : 'butt');
    ctx.setAttr('lineJoin', 'round');
    ctx.setAttr('strokeStyle', color);
    ctx.stroke();
    return;
  }

  const { x, y, width, height } = area(elementBox(shape));
  const r = withMargin ? Math.min(width, height, 28 / Math.abs(scale || 1)) / 2 : 0;
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
  ctx.setAttr('fillStyle', color);
  ctx.fill();
}

/** Igual que `paintArea`, pero desde el Group que contiene a los elementos */
function paintAreaFromParent(ctx: Context, shape: Konva.Shape, color: string) {
  const m = shape.getTransform().getMatrix();
  ctx.save();
  ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
  paintArea(ctx, shape, color, true);
  ctx.restore();
}

/** Los elementos del diseño son los únicos con id (los puntos del Transformer no tienen) */
const isElement = (node: Konva.Node): node is Konva.Shape =>
  node instanceof Konva.Shape && node.id() !== '' && node.draggable();

/**
 * `hitFunc` de los elementos: se tocan en toda su caja, también en los huecos del
 * dibujo. El margen extra lo agrega `GrabHalo`.
 */
export function elementHitFunc(ctx: Context, shape: Konva.Shape) {
  paintArea(ctx, shape, shape.colorKey, false);
}

interface Grabbed {
  shape: Konva.Shape;
  center: { x: number; y: number };
  offset: { x: number; y: number };
  scale: { x: number; y: number };
  lift: number;
  /** 0 = apoyado, 1 = levantado (puede pasarse un poco por el rebote) */
  progress: number;
}

/**
 * Área para agarrar los elementos, más grande que el dibujo: sin esto, errarle por
 * poco a una letra scrollea la página en vez de mover el texto. Mientras un
 * elemento está apretado se agranda y se ilumina su área, estilo iOS.
 *
 * Va antes que los elementos (queda por detrás): así, si el margen de uno cae
 * encima de otro, tocar justo sobre un dibujo siempre agarra ese dibujo.
 * Es puramente visual: no toca el diseño.
 */
export default function GrabHalo({ color }: { color: string }) {
  const haloRef = useRef<Konva.Shape>(null);

  useEffect(() => {
    const halo = haloRef.current;
    const stage = halo?.getStage();
    if (!halo || !stage) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let grabbed: Grabbed | null = null;
    let frame = 0;

    halo.sceneFunc((ctx) => {
      if (!grabbed?.shape.getLayer()) return;
      ctx.save();
      ctx.setAttr('globalAlpha', Math.max(0, Math.min(1, grabbed.progress)));
      paintAreaFromParent(ctx, grabbed.shape, color);
      ctx.restore();
    });

    // Cada margen se pinta con el color clave de su elemento: para Konva, tocar
    // el margen es tocar el elemento.
    halo.hitFunc((ctx) => {
      halo
        .getLayer()
        ?.find(isElement)
        .forEach((node) => {
          if (isElement(node)) paintAreaFromParent(ctx, node, node.colorKey);
        });
    });
    halo.getLayer()?.batchDraw();

    /** Escala alrededor del centro moviendo el offset: x/y no cambian, así el drag no se entera */
    const apply = (g: Grabbed, progress: number) => {
      const s = 1 + (g.lift - 1) * progress;
      g.progress = progress;
      g.shape.setAttrs({
        scaleX: g.scale.x * s,
        scaleY: g.scale.y * s,
        offsetX: g.center.x - (g.center.x - g.offset.x) / s,
        offsetY: g.center.y - (g.center.y - g.offset.y) / s,
      });
      halo.getLayer()?.batchDraw();
    };

    /** Deja el elemento exactamente como estaba */
    const settle = () => {
      cancelAnimationFrame(frame);
      if (!grabbed) return;
      const { shape, scale, offset } = grabbed;
      shape.setAttrs({ scaleX: scale.x, scaleY: scale.y, offsetX: offset.x, offsetY: offset.y });
      grabbed = null;
      halo.getLayer()?.batchDraw();
    };

    const animate = (to: 0 | 1) => {
      cancelAnimationFrame(frame);
      const g = grabbed;
      if (!g) return;
      const from = g.progress;
      const duration = reducedMotion ? 0 : to === 1 ? LIFT_MS : DROP_MS;
      const startedAt = performance.now();
      const step = (now: number) => {
        const t = duration === 0 ? 1 : Math.max(0, Math.min(1, (now - startedAt) / duration));
        // Al levantar rebota apenas (easeOutBack); al soltar frena suave
        const eased = to === 1 ? 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2 : 1 - (1 - t) ** 3;
        apply(g, from + (to - from) * eased);
        if (t < 1) frame = requestAnimationFrame(step);
        else if (to === 0) settle();
      };
      frame = requestAnimationFrame(step);
    };

    const handlePress = (e: KonvaEventObject<MouseEvent | TouchEvent>) => {
      settle();
      const shape = e.target;
      if (!isElement(shape)) return;
      if ('touches' in e.evt && e.evt.touches.length > 1) return;
      grabbed = {
        shape,
        center: elementCenter(shape),
        offset: shape.offset(),
        scale: { x: shape.scaleX(), y: shape.scaleY() },
        lift: liftScale(elementBox(shape), shape.getAbsoluteScale().x),
        progress: 0,
      };
      animate(1);
    };
    const handleRelease = () => animate(0);

    stage.on('mousedown.grab touchstart.grab', handlePress);
    window.addEventListener('mouseup', handleRelease);
    window.addEventListener('touchend', handleRelease);
    window.addEventListener('touchcancel', handleRelease);
    return () => {
      settle();
      stage.off('mousedown.grab touchstart.grab');
      window.removeEventListener('mouseup', handleRelease);
      window.removeEventListener('touchend', handleRelease);
      window.removeEventListener('touchcancel', handleRelease);
    };
  }, [color]);

  return <Shape ref={haloRef} />;
}
