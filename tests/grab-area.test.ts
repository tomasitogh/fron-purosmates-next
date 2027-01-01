import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { expandToGrabArea, liftScale } from '../lib/customize/grab-area.ts';

void describe('personalizador: área para agarrar los elementos', () => {
  void it('suma margen alrededor y mantiene el centro', () => {
    assert.deepEqual(expandToGrabArea({ x: -50, y: -20, width: 100, height: 40 }, 1), {
      x: -64,
      y: -34,
      width: 128,
      height: 68,
    });
  });

  void it('un elemento finito o muy chico igual mide 44 px para el dedo', () => {
    const area = expandToGrabArea({ x: -50, y: 0, width: 100, height: 0 }, 0.5);
    assert.equal(area.height * 0.5, 44);
    assert.equal(area.y + area.height / 2, 0);
  });

  void it('el margen en pantalla no depende de la escala del elemento', () => {
    const box = { x: 0, y: 0, width: 200, height: 200 };
    for (const scale of [0.25, 1, 3, -1]) {
      const area = expandToGrabArea(box, scale);
      assert.ok(Math.abs((area.width - box.width) * Math.abs(scale) - 28) < 1e-9);
    }
  });

  void it('al apretar, los chicos crecen 15 % y los grandes no más de 18 px', () => {
    assert.equal(liftScale({ x: 0, y: 0, width: 40, height: 40 }, 1), 1.15);
    const big = liftScale({ x: 0, y: 0, width: 300, height: 80 }, 1);
    assert.ok(Math.abs((big - 1) * 300 - 18) < 1e-9);
  });
});
