import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCustomizedQty,
  designSlots,
  variantCustomizedQty,
  variantTotalQty,
} from '../lib/cartCustomization.ts';

const imperial = { variantId: 7, name: 'Imperial Deluxe', qty: 2, hasCustomization: false };
const bombilla = { variantId: 9, name: 'Bombilla', qty: 1, hasCustomization: false };

void describe('elegir cuántos mates del mismo producto van personalizados', () => {
  void it('2 iguales, 1 personalizado: queda una línea con grabado y otra sin', () => {
    const items = applyCustomizedQty([imperial, bombilla], 7, 1);
    assert.deepEqual(
      items.map((i) => [i.variantId, i.qty, i.hasCustomization]),
      [
        [7, 1, true],
        [7, 1, false],
        [9, 1, false],
      ]
    );
    assert.equal(variantTotalQty(items, 7), 2);
    assert.equal(variantCustomizedQty(items, 7), 1);
  });

  void it('2 iguales, los 2 personalizados: una línea con grabado de 2', () => {
    const items = applyCustomizedQty(applyCustomizedQty([imperial], 7, 1), 7, 2);
    assert.deepEqual(items, [{ ...imperial, qty: 2, hasCustomization: true }]);
  });

  void it('volver a ninguno junta todo en la línea sin grabado', () => {
    const split = applyCustomizedQty([bombilla, imperial], 7, 1);
    const items = applyCustomizedQty(split, 7, 0);
    assert.deepEqual(items, [bombilla, { ...imperial, qty: 2, hasCustomization: false }]);
  });

  void it('nunca cambia el total ni pasa del máximo', () => {
    const items = applyCustomizedQty([imperial], 7, 5);
    assert.equal(variantTotalQty(items, 7), 2);
    assert.equal(variantCustomizedQty(items, 7), 2);
    assert.equal(variantCustomizedQty(applyCustomizedQty([imperial], 7, -1), 7), 0);
  });

  void it('otra variante no se toca', () => {
    assert.deepEqual(applyCustomizedQty([bombilla], 7, 1), [bombilla]);
  });
});

void describe('un diseño por cada mate personalizado', () => {
  void it('2 mates iguales personalizados piden 2 diseños', () => {
    const slots = designSlots([{ ...imperial, hasCustomization: true }, bombilla]);
    assert.deepEqual(
      slots.map((s) => [s.key, s.unit, s.unitsOfVariant, s.position]),
      [
        ['7-1', 1, 2, 1],
        ['7-2', 2, 2, 2],
      ]
    );
  });

  void it('sin grabado no pide diseño', () => {
    assert.equal(designSlots([imperial, bombilla]).length, 0);
  });

  void it('numera los diseños de todo el pedido', () => {
    const slots = designSlots([
      { variantId: 1, qty: 1, hasCustomization: true },
      { variantId: 2, qty: 2, hasCustomization: true },
    ]);
    assert.deepEqual(
      slots.map((s) => s.position),
      [1, 2, 3]
    );
  });
});
