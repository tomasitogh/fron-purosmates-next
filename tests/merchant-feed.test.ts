import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildMerchantFeed, toFeedItem, type FeedProduct } from '../lib/merchantFeed.ts';

const BASE = 'https://www.purosmates.com.ar';
const product = (p: Partial<FeedProduct> = {}): FeedProduct => ({
  id: 7,
  name: 'Mate Imperial <b>Alpaca</b>',
  description: '<p>Calabaza   curada</p>',
  price: 45000,
  slug: 'mate-imperial',
  active: true,
  variants: [{ stock: 0 }, { stock: 3 }],
  images: [{ url: 'https://res.cloudinary.com/x/a.jpg' }, { url: '/uploads/b.jpg' }],
  category: { description: 'Mates' },
  ...p,
});

void describe('feed de Google Merchant Center', () => {
  void it('publica un producto con stock con el precio público y links absolutos', () => {
    const item = toFeedItem(product(), BASE);
    assert.ok(item);
    assert.equal(item.price, '45000.00 ARS');
    assert.equal(item.title, 'Mate Imperial Alpaca');
    assert.equal(item.description, 'Calabaza curada');
    assert.equal(item.link, `${BASE}/producto/mate-imperial`);
    assert.deepEqual(item.additionalImageLinks, [`${BASE}/uploads/b.jpg`]);
    assert.equal(item.brand, 'Puros Mates');
  });

  void it('no publica productos sin stock, inactivos, sin slug, sin precio o sin imagen', () => {
    assert.equal(toFeedItem(product({ variants: [{ stock: 0 }] }), BASE), null);
    assert.equal(toFeedItem(product({ active: false }), BASE), null);
    assert.equal(toFeedItem(product({ slug: null }), BASE), null);
    assert.equal(toFeedItem(product({ price: null }), BASE), null);
    assert.equal(toFeedItem(product({ images: [] }), BASE), null);
  });

  void it('usa el stock total cuando el producto no trae variantes', () => {
    assert.ok(toFeedItem(product({ variants: [], totalStock: 2 }), BASE));
    assert.equal(toFeedItem(product({ variants: [], totalStock: 0 }), BASE), null);
  });

  void it('arma un XML válido y escapa caracteres especiales', () => {
    const feed = buildMerchantFeed(
      [product({ name: 'Mate & Bombilla "Pampa"' }), product({ id: 8, variants: [{ stock: 0 }] })],
      BASE
    );
    assert.ok(feed.startsWith('<?xml'));
    assert.ok(feed.includes('xmlns:g="http://base.google.com/ns/1.0"'));
    assert.ok(feed.includes('<g:title>Mate &amp; Bombilla &quot;Pampa&quot;</g:title>'));
    assert.equal(feed.match(/<item>/g)?.length, 1);
    assert.ok(feed.includes('<g:identifier_exists>no</g:identifier_exists>'));
  });
});
