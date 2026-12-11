import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  productGroup,
  searchProductsGrouped,
  searchVariantOptions,
} from '../lib/adminProductSearch.ts';

const products = [
  { id: 1, name: 'Yerbera de Cuero', category: { description: 'Accesorios' } },
  { id: 2, name: 'Mate Torpedo Algarrobo', category: { description: 'Mates' } },
  { id: 3, name: 'Bombilla de Alpaca Pico Loro', category: { description: 'Bombillas' } },
  { id: 4, name: 'Mate Camionero', category: { description: 'Mates' } },
  { id: 5, name: 'Bombilla Pinza', category: { description: 'Bombillas' } },
  { id: 6, name: 'Tarjeta de regalo', category: null },
  { id: 7, name: 'Yerba Mate Playadito 1kg', category: { description: 'Yerbas' } },
];

void describe('buscador de productos del pedido manual', () => {
  void it('sin texto muestra todo en orden: Mates, Bombillas, Yerbas, Accesorios, Otros', () => {
    const groups = searchProductsGrouped(products, '');
    assert.deepEqual(
      groups.map((g) => g.group),
      ['Mates', 'Bombillas', 'Yerbas', 'Accesorios', 'Otros']
    );
    assert.deepEqual(
      groups.flatMap((g) => g.products.map((p) => p.id)),
      [4, 2, 3, 5, 7, 1, 6]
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

  void it('las yerbas van en su grupo aunque el nombre diga "mate"', () => {
    assert.equal(productGroup({ id: 9, name: 'Yerba Mate Rosamonte', category: null }), 'Yerbas');
    assert.equal(
      productGroup({ id: 9, name: 'Playadito 500g', category: { description: 'Yerba' } }),
      'Yerbas'
    );
    // Una yerbera es un accesorio, no una yerba.
    assert.equal(productGroup({ id: 9, name: 'Yerbera de Cuero', category: null }), 'Otros');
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

void describe('opciones por variante del pedido manual', () => {
  const v = (id: number, name: string, stock: number, active = true) => ({
    id,
    name,
    stock,
    active,
  });
  const withVariants = [
    {
      id: 1,
      name: 'Mate Camionero',
      category: { description: 'Mates' },
      variants: [v(11, 'Negro', 2), v(12, 'Marrón', 0), v(13, 'Suela', 4, false)],
    },
    {
      id: 2,
      name: 'Bombilla Pinza',
      category: { description: 'Bombillas' },
      variants: [v(21, 'Única', 5)],
    },
  ];
  const labels = (q: string) =>
    searchVariantOptions(withVariants, q).flatMap((g) =>
      g.options.map((o) => `${o.product.name}/${o.variant.name}`)
    );

  void it('una opción por variante activa, en orden de grupos', () => {
    assert.deepEqual(labels(''), [
      'Mate Camionero/Negro',
      'Mate Camionero/Marrón',
      'Bombilla Pinza/Única',
    ]);
  });

  void it('"bom" trae las bombillas', () => {
    assert.deepEqual(labels('bom'), ['Bombilla Pinza/Única']);
  });

  void it('busca también por el nombre de la variante', () => {
    assert.deepEqual(labels('camionero marron'), ['Mate Camionero/Marrón']);
    assert.deepEqual(labels('negro'), ['Mate Camionero/Negro']);
  });
});
