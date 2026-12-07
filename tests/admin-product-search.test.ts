import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { productGroup, searchProductsGrouped } from '../lib/adminProductSearch.ts';

const products = [
  { id: 1, name: 'Yerbera de Cuero', category: { description: 'Accesorios' } },
  { id: 2, name: 'Mate Torpedo Algarrobo', category: { description: 'Mates' } },
  { id: 3, name: 'Bombilla de Alpaca Pico Loro', category: { description: 'Bombillas' } },
  { id: 4, name: 'Mate Camionero', category: { description: 'Mates' } },
  { id: 5, name: 'Bombilla Pinza', category: { description: 'Bombillas' } },
  { id: 6, name: 'Tarjeta de regalo', category: null },
];

void describe('buscador de productos del pedido manual', () => {
  void it('sin texto muestra todo en orden: Mates, Bombillas, Accesorios, Otros', () => {
    const groups = searchProductsGrouped(products, '');
    assert.deepEqual(
      groups.map((g) => g.group),
      ['Mates', 'Bombillas', 'Accesorios', 'Otros']
    );
    assert.deepEqual(
      groups.flatMap((g) => g.products.map((p) => p.id)),
      [4, 2, 3, 5, 1, 6]
    );
  });

  void it('filtra mientras se escribe, sin importar mayúsculas ni tildes', () => {
    const ids = (q: string) =>
      searchProductsGrouped(products, q).flatMap((g) => g.products.map((p) => p.id));
    assert.deepEqual(ids('cami'), [4]);
    assert.deepEqual(ids('BOMB'), [3, 5]);
    assert.deepEqual(ids('bombilla alpaca'), [3]);
    assert.deepEqual(ids('algarróbo'), [2]);
    assert.deepEqual(ids('nada que ver'), []);
  });

  void it('también busca por categoría', () => {
    const ids = searchProductsGrouped(products, 'accesorios').flatMap((g) =>
      g.products.map((p) => p.id)
    );
    assert.deepEqual(ids, [1]);
  });

  void it('agrupa por nombre si el producto no tiene categoría', () => {
    assert.equal(productGroup({ id: 9, name: 'Mate Imperial' }), 'Mates');
    assert.equal(productGroup({ id: 9, name: 'Bombilla Pico Loro', category: null }), 'Bombillas');
    assert.equal(
      productGroup({ id: 9, name: 'Cepillo', category: { description: 'Accesorios para mate' } }),
      'Accesorios'
    );
  });
});
