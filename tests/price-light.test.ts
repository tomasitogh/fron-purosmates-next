import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getPriceLight, minHealthyMarginPercent } from '../lib/priceLight.ts';

// Ejemplo acordado: costo $20.000 y margen 100% (corte en +50%).
void describe('semáforo de precios (Hoja 2)', () => {
  void it('rojo si el precio es igual o menor al costo', () => {
    assert.equal(getPriceLight(18000, 20000, 100), 'red');
    assert.equal(getPriceLight(20000, 20000, 100), 'red');
  });

  void it('amarillo si gana algo hasta la mitad del margen, inclusive', () => {
    assert.equal(getPriceLight(20100, 20000, 100), 'yellow');
    // +$5.000 sobre $20.000 (25%): antes daba verde por superar los $2.000 fijos.
    assert.equal(getPriceLight(25000, 20000, 100), 'yellow');
    assert.equal(getPriceLight(29900, 20000, 100), 'yellow');
    assert.equal(getPriceLight(30000, 20000, 100), 'yellow');
  });

  void it('verde si gana más de la mitad del margen', () => {
    assert.equal(getPriceLight(30100, 20000, 100), 'green');
    assert.equal(getPriceLight(40000, 20000, 100), 'green');
  });

  void it('el corte sigue al margen elegido en la hoja', () => {
    assert.equal(minHealthyMarginPercent(60), 30);
    assert.equal(getPriceLight(26000, 20000, 60), 'yellow');
    assert.equal(getPriceLight(26100, 20000, 60), 'green');
  });

  void it('un margen inválido no rompe el semáforo', () => {
    assert.equal(minHealthyMarginPercent(Number.NaN), 0);
    assert.equal(minHealthyMarginPercent(-10), 0);
    assert.equal(getPriceLight(20000, 20000, Number.NaN), 'red');
    assert.equal(getPriceLight(20100, 20000, Number.NaN), 'green');
  });
});
