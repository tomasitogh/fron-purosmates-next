import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isCheckoutOpened,
  returnToCheckoutDesigns,
  setCheckoutOpened,
  takeJumpToDesigns,
} from '../lib/checkoutFlow.ts';

void describe('volver del personalizador al checkout', () => {
  void it('al volver, el formulario queda abierto y salta a los diseños una sola vez', () => {
    setCheckoutOpened(false);
    returnToCheckoutDesigns();
    assert.equal(isCheckoutOpened(), true);
    assert.equal(takeJumpToDesigns(), true);
    assert.equal(takeJumpToDesigns(), false);
  });

  void it('después de comprar vuelve a empezar cerrado', () => {
    returnToCheckoutDesigns();
    setCheckoutOpened(false);
    assert.equal(isCheckoutOpened(), false);
    assert.equal(takeJumpToDesigns(), false);
  });
});
