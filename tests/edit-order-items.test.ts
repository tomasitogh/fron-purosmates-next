import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  displayTotal,
  orderItemToRow,
  toEditItemPayload,
  totalToSend,
} from '../lib/editOrderItems.ts';
import { addFreeItem, addOneUnit, itemsTotal, unitsToOrder } from '../lib/manualOrderItems.ts';

const mate = {
  id: 100,
  quantity: 1,
  price: 45000,
  variantId: 10,
  variantSku: 'MATE-NEGRO',
  variantAttributes: { color: 'Negro' },
  product: { id: 1, name: 'Mate imperial' },
};

const bombilla = {
  productId: 2,
  productName: 'Bombilla pico de loro',
  variantId: 20,
  variantName: 'Alpaca',
  variantStock: 3,
  unitPrice: 8000,
  customizationCost: 0,
  isCustomizable: false,
};

void describe('editar productos de un pedido (lápiz)', () => {
  void it('un ítem que ya estaba conserva su id y su precio (con grabado incluido)', () => {
    const row = orderItemToRow({ ...mate, price: 52000, hasCustomization: true });
    assert.equal(row.orderItemId, 100);
    assert.equal(row.productName, 'Mate imperial');
    assert.equal(row.variantName, 'Negro');
    assert.deepEqual(toEditItemPayload(row), {
      orderItemId: 100,
      quantity: 1,
      hasCustomization: true,
      unitPrice: 52000,
    });
  });

  void it('sumar la bombilla al pedido de Juan: el total pasa de $45.000 a $53.000', () => {
    const rows = addOneUnit([orderItemToRow(mate)], bombilla);
    assert.equal(rows.length, 2);
    assert.equal(itemsTotal(rows), 53000);
    assert.deepEqual(toEditItemPayload(rows[1]), {
      variantId: 20,
      quantity: 1,
      hasCustomization: false,
      unitPrice: 8000,
    });
  });

  void it('las unidades que ya estaban no se avisan como "a pedido"', () => {
    const row = orderItemToRow({ ...mate, quantity: 3 });
    assert.equal(unitsToOrder([row], 0), 0);
  });

  void it('un ítem libre de un pedido manual se edita por su id', () => {
    const row = orderItemToRow({ id: 7, quantity: 1, price: 15000, customName: 'Base de cuero' });
    assert.equal(row.productName, 'Base de cuero');
    assert.equal(toEditItemPayload(row).orderItemId, 7);
  });

  void it('se pueden agregar ítems libres nuevos', () => {
    const result = addFreeItem([orderItemToRow(mate)], { name: 'Funda', unitPrice: 6000 });
    assert.equal(result.ok, true);
    assert.equal(toEditItemPayload(result.items[1]).customName, 'Funda');
  });

  void it('total: sin precio a mano se manda null (suma); a mano se respeta aunque cambien los productos', () => {
    const rows = addOneUnit([orderItemToRow(mate)], bombilla);
    assert.equal(totalToSend(null), null);
    assert.equal(displayTotal(rows, null), 53000);
    assert.equal(totalToSend('50000'), 50000);
    assert.equal(totalToSend('50.000'), 50000);
    assert.equal(displayTotal(rows, '50000'), 50000);
    assert.equal(totalToSend('abc'), null);
    assert.equal(totalToSend('  '), null);
    assert.equal(totalToSend('-5'), null);
  });
});
