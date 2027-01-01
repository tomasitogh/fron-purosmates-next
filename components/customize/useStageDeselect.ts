import { useRef } from 'react';
import type { KonvaEventObject } from 'konva/lib/Node';

/** Movimiento (px de pantalla) a partir del cual un toque es scroll y no tap */
const TAP_MAX_MOVE_PX = 10;

const isStage = (e: KonvaEventObject<MouseEvent | TouchEvent>) => e.target === e.target.getStage();

/**
 * Deselecciona al tocar una zona vacía del lienzo.
 *
 * En touch espera al tap en vez de actuar al apoyar el dedo: si no, scrollear
 * la página sobre el lienzo cerraría el editor del elemento. Konva también
 * dispara `tap` al terminar un scroll (el lienzo se mueve junto con el dedo),
 * por eso se compara la posición en pantalla y no la relativa al lienzo.
 */
export function useStageDeselect(onSelect: (id: string | null) => void) {
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  return {
    onMouseDown: (e: KonvaEventObject<MouseEvent>) => {
      if (isStage(e)) onSelect(null);
    },
    onTouchStart: (e: KonvaEventObject<TouchEvent>) => {
      const touch = e.evt.touches[0];
      touchStartRef.current =
        touch && isStage(e) && e.evt.touches.length === 1
          ? { x: touch.clientX, y: touch.clientY }
          : null;
    },
    onTap: (e: KonvaEventObject<TouchEvent>) => {
      const start = touchStartRef.current;
      const touch = e.evt.changedTouches[0];
      if (!start || !touch || !isStage(e)) return;
      const moved = Math.hypot(touch.clientX - start.x, touch.clientY - start.y);
      if (moved <= TAP_MAX_MOVE_PX) onSelect(null);
    },
  };
}
