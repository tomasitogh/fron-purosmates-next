import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getPublicPrice, productHasStock } from '../lib/stock.ts';

void describe('productHasStock', () => {
  void it('hay stock si al menos una variante tiene stock', () => {
    assert.equal(productHasStock({ variants: [{ stock: 0 }, { stock: 2 }] }), true);
  });

  void it('no hay stock si todas las variantes están en 0', () => {
    assert.equal(productHasStock({ variants: [{ stock: 0 }, { stock: 0 }], totalStock: 5 }), false);
  });

  void it('sin variantes usa totalStock y después stock', () => {
    assert.equal(productHasStock({ totalStock: 3 }), true);
    assert.equal(productHasStock({ totalStock: 0, stock: 4 }), false);
    assert.equal(productHasStock({ stock: 1 }), true);
    assert.equal(productHasStock({}), false);
  });

  void it('un producto que no existe no tiene stock', () => {
    assert.equal(productHasStock(null), false);
    assert.equal(productHasStock(undefined), false);
  });
});

void describe('getPublicPrice', () => {
  void it('muestra el precio si hay stock', () => {
    assert.equal(getPublicPrice({ price: 25000, variants: [{ stock: 1 }] }), 25000);
  });

  void it('oculta el precio de un producto publicado sin stock', () => {
    assert.equal(getPublicPrice({ price: 25000, variants: [{ stock: 0 }] }), null);
    assert.equal(getPublicPrice({ price: 25000, totalStock: 0 }), null);
  });

  void it('el precio vuelve a aparecer cuando se repone el stock', () => {
    const product = { price: 25000, variants: [{ stock: 0 }] };
    assert.equal(getPublicPrice(product), null);
    product.variants[0].stock = 3;
    assert.equal(getPublicPrice(product), 25000);
  });

  void it('sin precio cargado devuelve null aunque haya stock', () => {
    assert.equal(getPublicPrice({ variants: [{ stock: 1 }] }), null);
    assert.equal(getPublicPrice({ price: null, totalStock: 1 }), null);
    assert.equal(getPublicPrice({ price: Number.NaN, totalStock: 1 }), null);
  });
});
