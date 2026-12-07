import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { commitNumberDraft, parseNumberDraft } from '../lib/numberDraft.ts';

void describe('campos numéricos que se pueden borrar (stock, orden de banners, márgenes)', () => {
  void it('el campo vacío no se convierte en 0 mientras se escribe', () => {
    assert.equal(parseNumberDraft(''), null);
    assert.equal(parseNumberDraft('   '), null);
  });

  void it('pasar de 0 a 3: borrar y escribir 3 da 3 (no 30)', () => {
    assert.equal(parseNumberDraft('3'), 3);
    assert.equal(parseNumberDraft('15'), 15);
  });

  void it('acepta decimales con punto o coma, y no toma números a medio escribir', () => {
    assert.equal(parseNumberDraft('12.5'), 12.5);
    assert.equal(parseNumberDraft('12,5'), 12.5);
    assert.equal(parseNumberDraft('-'), null);
    assert.equal(parseNumberDraft('.'), null);
    assert.equal(parseNumberDraft('abc'), null);
  });

  void it('al salir del campo vacío usa el valor por defecto, o no cambia nada', () => {
    assert.equal(commitNumberDraft('', 0), 0);
    assert.equal(commitNumberDraft(''), null);
    assert.equal(commitNumberDraft('7', 0), 7);
  });
});
