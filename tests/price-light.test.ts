import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getPriceLight, minHealthyMarginPercent } from '../lib/priceLight.ts';

void describe('semáforo de precios (Hoja 2)', () => {
  void it('rojo si el precio de la web es menor al costo', () => {
    assert.equal(getPriceLight(19000, 20000, 100), 'red');
  });

  void it('amarillo si cubre el costo pero gana poco', () => {
    assert.equal(getPriceLight(20000, 20000, 100), 'yellow');
    // +$4.000 sobre $20.000 (20%): antes daba verde por superar los $2.000 fijos.
    assert.equal(getPriceLight(24000, 20000, 100), 'yellow');
    assert.equal(getPriceLight(29999, 20000, 100), 'yellow');
  });

  void it('verde desde la mitad del margen elegido', () => {
    assert.equal(getPriceLight(30000, 20000, 100), 'green');
    assert.equal(getPriceLight(40000, 20000, 100), 'green');
  });

  void it('el umbral sigue al margen elegido en la hoja', () => {
    assert.equal(minHealthyMarginPercent(60), 30);
    assert.equal(getPriceLight(25000, 20000, 60), 'yellow');
    assert.equal(getPriceLight(26000, 20000, 60), 'green');
  });

  void it('un margen inválido no rompe el semáforo', () => {
    assert.equal(minHealthyMarginPercent(Number.NaN), 0);
    assert.equal(minHealthyMarginPercent(-10), 0);
    assert.equal(getPriceLight(20000, 20000, Number.NaN), 'green');
  });
});
