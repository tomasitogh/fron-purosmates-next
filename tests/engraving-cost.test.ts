import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatEngravingCost, parseEngravingCostInput } from '../lib/engravingCost.ts';

void test('precio del grabado: acepta el formato argentino', () => {
  assert.equal(parseEngravingCostInput('28000'), 28000);
  assert.equal(parseEngravingCostInput('28.000'), 28000);
  assert.equal(parseEngravingCostInput('$ 28.000'), 28000);
  assert.equal(parseEngravingCostInput(' 1.250.000 '), 1250000);
  assert.equal(parseEngravingCostInput('28.000,50'), 28000.5);
  assert.equal(parseEngravingCostInput('0'), 0);
});

void test('precio del grabado: rechaza lo que no es un precio', () => {
  assert.equal(parseEngravingCostInput(''), null);
  assert.equal(parseEngravingCostInput('abc'), null);
  assert.equal(parseEngravingCostInput('-5'), null);
  assert.equal(parseEngravingCostInput('28,5,5'), null);
  assert.equal(parseEngravingCostInput('20.000.000'), null);
});

void test('precio del grabado: se muestra con separador de miles', () => {
  assert.equal(formatEngravingCost(28000), '28.000');
  assert.equal(parseEngravingCostInput(formatEngravingCost(32500)), 32500);
});
