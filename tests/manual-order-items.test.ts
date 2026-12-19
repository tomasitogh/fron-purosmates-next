import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addFreeItem,
  addOneUnit,
  itemsTotal,
  setCustomization,
  setQuantity,
  toOrderItemPayload,
  unitsToOrder,
  type ItemsResult,
  type ManualItemRow,
  manualPaymentStatus,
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

const ok = (r: ItemsResult): ManualItemRow[] => {
  assert.equal(r.ok, true, r.ok ? '' : r.error);
  return r.items;
};

void describe('ítems del pedido manual', () => {
  void it('elegir un producto lo suma directo con cantidad 1', () => {
    const items = addOneUnit([], camioneroNegro);
    assert.equal(items.length, 1);
    assert.equal(items[0].quantity, 1);
    assert.equal(items[0].hasCustomization, false);
  });

  void it('elegir la misma variante otra vez suma 1 a la cantidad', () => {
    const items = addOneUnit(addOneUnit([], camioneroNegro), camioneroNegro);
    assert.equal(items.length, 1);
    assert.equal(items[0].quantity, 2);
  });

  void it('deja cargar productos sin stock y avisa cuántos van a pedido', () => {
    const sinStock = addOneUnit([], { ...bombilla, variantStock: 0 });
    assert.equal(sinStock.length, 1);
    assert.equal(unitsToOrder(sinStock, 0), 1);

    let items = addOneUnit([], bombilla); // stock 1
    assert.equal(unitsToOrder(items, 0), 0);
    items = addOneUnit(items, bombilla);
    assert.equal(items[0].quantity, 2);
    assert.equal(unitsToOrder(items, 0), 1);
  });

  void it('la cantidad no baja de 1 ni la limita el stock', () => {
    const items = addOneUnit([], camioneroNegro);
    assert.equal(setQuantity(items, 0, 10)[0].quantity, 10);
    assert.equal(setQuantity(items, 0, 0)[0].quantity, 1);
  });

  void it('con y sin grabado de la misma variante comparten el stock', () => {
    let items = addOneUnit([], camioneroNegro);
    items = setQuantity(setCustomization(items, 0, true), 0, 2);
    items = setQuantity(addOneUnit(items, camioneroNegro), 1, 2); // fila nueva, sin grabado
    assert.equal(items.length, 2);
    assert.equal(unitsToOrder(items, 0), 0); // usa 2 de 3
    assert.equal(unitsToOrder(items, 1), 1); // queda 1, pide 2
  });

  void it('el grabado solo se aplica a productos personalizables y suma al total', () => {
    let items = addOneUnit(addOneUnit([], camioneroNegro), bombilla);
    items = setCustomization(items, 0, true);
    items = setCustomization(items, 1, true);
    assert.equal(items[1].hasCustomization, false);
    assert.equal(itemsTotal(items), 30000 + 5000 + 8000);
  });

  void it('agrega un ítem libre con nombre y precio a mano', () => {
    let items = addOneUnit([], camioneroNegro);
    items = ok(
      addFreeItem(items, { name: '  Base de cuero del criollo ', unitPrice: 15000, quantity: 2 })
    );
    assert.equal(items.length, 2);
    assert.equal(items[1].productName, 'Base de cuero del criollo');
    assert.equal(unitsToOrder(items, 1), 0);
    assert.equal(itemsTotal(items), 30000 + 15000 * 2);
    // Elegir otra vez el mismo producto no se mezcla con el ítem libre.
    items = addOneUnit(items, camioneroNegro);
    assert.equal(items[0].quantity, 2);
  });

  void it('un ítem libre necesita nombre y precio válido', () => {
    assert.equal(addFreeItem([], { name: '  ', unitPrice: 1000 }).ok, false);
    assert.equal(addFreeItem([], { name: 'Base', unitPrice: Number.NaN }).ok, false);
    assert.equal(addFreeItem([], { name: 'Base', unitPrice: -1 }).ok, false);
    assert.equal(ok(addFreeItem([], { name: 'Regalo', unitPrice: 0 }))[0].unitPrice, 0);
  });

  void it('al backend manda variante o nombre libre según el ítem', () => {
    let items = setCustomization(addOneUnit([], camioneroNegro), 0, true);
    items = ok(addFreeItem(items, { name: 'Base de cuero', unitPrice: 15000 }));
    assert.deepEqual(toOrderItemPayload(items[0]), {
      variantId: 11,
      quantity: 1,
      hasCustomization: true,
      unitPrice: 35000,
    });
    assert.deepEqual(toOrderItemPayload(items[1]), {
      customName: 'Base de cuero',
      quantity: 1,
      hasCustomization: false,
      unitPrice: 15000,
    });
  });
});

void describe('pedido manual: cómo paga y si ya pagó', () => {
  void it('sin pagar queda pendiente, pague como pague', () => {
    assert.equal(manualPaymentStatus('cash', false), 'PENDING');
    assert.equal(manualPaymentStatus('mp', false), 'PENDING');
  });

  void it('pagado: Mercado Pago es PAID_MP; efectivo y transferencia, PAID_CASH', () => {
    assert.equal(manualPaymentStatus('mp', true), 'PAID_MP');
    assert.equal(manualPaymentStatus('cash', true), 'PAID_CASH');
    assert.equal(manualPaymentStatus('transfer', true), 'PAID_CASH');
  });
});
