import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  autoAssignDesigns,
  savedDesignFileName,
  savedDesignLabel,
  type SavedDesign,
} from '../lib/customize/saved-designs.ts';

function design(id: string, forSlot?: string): SavedDesign {
  return {
    id,
    surface: 'virola',
    elements: [{ id: 'e', type: 'shape', shape: 'heart', x: 0, y: 0, rotation: 0, scale: 1 }],
    createdAt: 0,
    ...(forSlot ? { forSlot } : {}),
  };
}

void describe('diseños del personalizador en el carrito', () => {
  void it('dos diseños van a dos mates distintos, sin repetir', () => {
    const result = autoAssignDesigns(['7-1', '7-2'], [design('a'), design('b')], {});
    assert.deepEqual(result, { '7-1': 'a', '7-2': 'b' });
  });

  void it('no pisa un mate que ya tiene diseño ni reusa ese diseño', () => {
    const result = autoAssignDesigns(['7-1', '7-2'], [design('a'), design('b')], { '7-1': 'a' });
    assert.deepEqual(result, { '7-2': 'b' });
  });

  void it('un mate con archivo propio no recibe un diseño del personalizador', () => {
    const result = autoAssignDesigns(['7-1', '9-1'], [design('a')], { '7-1': 'file' });
    assert.deepEqual(result, { '9-1': 'a' });
  });

  void it('el diseño hecho para un mate va a ese mate', () => {
    const result = autoAssignDesigns(['7-1', '9-1'], [design('a'), design('b', '7-1')], {});
    assert.deepEqual(result, { '7-1': 'b', '9-1': 'a' });
  });

  void it('con menos diseños que mates, los últimos quedan pendientes', () => {
    const result = autoAssignDesigns(['7-1', '7-2', '9-1'], [design('a')], {});
    assert.deepEqual(result, { '7-1': 'a' });
  });

  void it('nombres numerados según el orden en que se agregaron', () => {
    const list = [design('a'), design('b')];
    assert.equal(savedDesignLabel(list, list[1]), 'Diseño 2 · Virola');
    assert.equal(savedDesignFileName(list, list[1], 'png'), 'grabado-virola-2.png');
  });
});
