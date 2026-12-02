import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getPriceLight } from '../lib/priceLight.ts';

// Costo $20.000: verde desde +100% ($40.000), amarillo de +25% ($25.000) a +99%.
void describe('semáforo de precios (Hoja 2)', () => {
  void it('rojo si es igual o menor al costo', () => {
    assert.equal(getPriceLight(18000, 20000), 'red');
    assert.equal(getPriceLight(20000, 20000), 'red');
  });

  void it('rojo si gana menos de +25%', () => {
    assert.equal(getPriceLight(22000, 20000), 'red');
    assert.equal(getPriceLight(24900, 20000), 'red');
  });

  void it('amarillo de +25% a +99%', () => {
    assert.equal(getPriceLight(25000, 20000), 'yellow');
    assert.equal(getPriceLight(30000, 20000), 'yellow');
    assert.equal(getPriceLight(39800, 20000), 'yellow');
  });

  void it('verde desde +100%', () => {
    assert.equal(getPriceLight(40000, 20000), 'green');
    assert.equal(getPriceLight(50000, 20000), 'green');
  });

  void it('funciona con costos con decimales (prorrateo de envío y packaging)', () => {
    assert.equal(getPriceLight(37000.5, 18500.25), 'green');
    assert.equal(getPriceLight(37000, 18500.25), 'yellow');
  });
});
