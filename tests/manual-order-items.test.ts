import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addOneUnit,
  itemsTotal,
  setCustomization,
  setQuantity,
  type ManualItemRow,
} from '../lib/manualOrderItems.ts';

const camioneroNegro = {
  productId: 1,
  productName: 'Mate Camionero',
  variantId: 11,
  variantName: 'Negro',
  variantStock: 3,
  unitPrice: 30000,
  customizationCost: 5000,
  isCustomizable: true,
};
const bombilla = {
  productId: 2,
  productName: 'Bombilla Pinza',
  variantId: 21,
  variantName: 'Única',
  variantStock: 1,
  unitPrice: 8000,
  customizationCost: 0,
  isCustomizable: false,
};

const ok = (r: ReturnType<typeof addOneUnit>): ManualItemRow[] => {
  assert.equal(r.ok, true, r.ok ? '' : r.error);
  return r.items;
};

void describe('ítems del pedido manual', () => {
  void it('elegir un producto lo suma directo con cantidad 1', () => {
    const items = ok(addOneUnit([], camioneroNegro));
    assert.equal(items.length, 1);
    assert.equal(items[0].quantity, 1);
    assert.equal(items[0].hasCustomization, false);
  });

  void it('elegir la misma variante otra vez suma 1 a la cantidad', () => {
    let items = ok(addOneUnit([], camioneroNegro));
    items = ok(addOneUnit(items, camioneroNegro));
    assert.equal(items.length, 1);
    assert.equal(items[0].quantity, 2);
  });

  void it('no deja pasarse del stock', () => {
    const items = ok(addOneUnit([], bombilla));
    const r = addOneUnit(items, bombilla);
    assert.equal(r.ok, false);
    assert.equal(r.items[0].quantity, 1);
    assert.equal(addOneUnit([], { ...bombilla, variantStock: 0 }).ok, false);
  });

  void it('la cantidad se puede cambiar entre 1 y el stock', () => {
    const items = ok(addOneUnit([], camioneroNegro));
    assert.equal(ok(setQuantity(items, 0, 3))[0].quantity, 3);
    assert.equal(setQuantity(items, 0, 4).ok, false);
    assert.equal(ok(setQuantity(items, 0, 0))[0].quantity, 1);
  });

  void it('con y sin grabado de la misma variante comparten el stock', () => {
    let items = ok(addOneUnit([], camioneroNegro));
    items = setCustomization(items, 0, true);
    items = ok(addOneUnit(items, camioneroNegro)); // fila nueva, sin grabado
    assert.equal(items.length, 2);
    items = ok(setQuantity(items, 1, 2)); // 1 + 2 = 3 = stock
    assert.equal(setQuantity(items, 1, 3).ok, false);
  });

  void it('el grabado solo se aplica a productos personalizables y suma al total', () => {
    let items = ok(addOneUnit([], camioneroNegro));
    items = ok(addOneUnit(items, bombilla));
    items = setCustomization(items, 0, true);
    items = setCustomization(items, 1, true);
    assert.equal(items[1].hasCustomization, false);
    assert.equal(itemsTotal(items), 30000 + 5000 + 8000);
  });
});
