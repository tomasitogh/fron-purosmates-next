import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  filtersLabel,
  matchesFilters,
  NO_FILTERS,
  orderLight,
  paymentInfo,
  shippingInfo,
  toggleFilter,
} from '../lib/orderTrafficLight.ts';

void describe('semáforo de pedidos (admin)', () => {
  void it('pago: rojo sin pagar o rechazado, verde pagado', () => {
    assert.equal(paymentInfo({ paymentStatus: 'PENDING' }).light, 'red');
    assert.equal(paymentInfo({}).label, 'Sin pagar');
    assert.deepEqual(paymentInfo({ paymentStatus: 'REJECTED_MP' }), {
      label: 'Rechazado MP',
      light: 'red',
    });
    assert.equal(paymentInfo({ paymentStatus: 'PAID_CASH' }).light, 'green');
    assert.equal(paymentInfo({ paymentStatus: 'PAID_MP' }).label, 'Pagado MP');
  });

  void it('entrega: pendiente rojo → confirmado amarillo → enviado naranja → entregado verde', () => {
    assert.equal(shippingInfo({ status: 'PENDING' }).light, 'red');
    assert.equal(shippingInfo({ status: 'CONFIRMED' }).light, 'yellow');
    assert.equal(shippingInfo({ status: 'SHIPPED' }).light, 'orange');
    assert.equal(shippingInfo({ status: 'DELIVERED' }).light, 'green');
    assert.equal(shippingInfo({ status: 'CANCELLED' }).light, 'gray');
  });

  void it('franja: rojo si no pagó, aunque esté entregado', () => {
    assert.equal(orderLight({ status: 'DELIVERED', paymentStatus: 'PENDING' }), 'red');
    assert.equal(orderLight({ status: 'CONFIRMED', paymentStatus: 'REJECTED_MP' }), 'red');
  });

  void it('franja: amarillo si pagó y falta entregar, verde si está todo, gris si se canceló', () => {
    assert.equal(orderLight({ status: 'SHIPPED', paymentStatus: 'PAID_CASH' }), 'yellow');
    assert.equal(orderLight({ status: 'DELIVERED', paymentStatus: 'PAID_MP' }), 'green');
    assert.equal(orderLight({ status: 'CANCELLED', paymentStatus: 'PAID_CASH' }), 'gray');
  });
});

void describe('filtros combinables de pedidos', () => {
  const delivered = { status: 'DELIVERED', paymentStatus: 'PENDING' };
  const deliveredPaid = { status: 'DELIVERED', paymentStatus: 'PAID_MP' };
  const confirmedUnpaid = { status: 'CONFIRMED', paymentStatus: 'PENDING' };

  void it('sin nada marcado muestra todo', () => {
    assert.equal(matchesFilters(delivered, NO_FILTERS), true);
    assert.equal(filtersLabel(NO_FILTERS), 'Todos');
  });

  void it('Entregado + Sin pagar = los entregados que todavía deben', () => {
    const f = { payment: ['PENDING'], shipping: ['DELIVERED'] };
    assert.equal(matchesFilters(delivered, f), true);
    assert.equal(matchesFilters(deliveredPaid, f), false);
    assert.equal(matchesFilters(confirmedUnpaid, f), false);
    assert.equal(filtersLabel(f), 'Sin pagar + Entregado');
  });

  void it('un rechazado de MP entra en "Sin pagar"', () => {
    const f = { payment: ['PENDING'], shipping: [] };
    assert.equal(matchesFilters({ status: 'CONFIRMED', paymentStatus: 'REJECTED_MP' }, f), true);
  });

  void it('varias opciones del mismo grupo se suman', () => {
    const f = { payment: [], shipping: ['PENDING', 'CONFIRMED'] };
    assert.equal(matchesFilters(confirmedUnpaid, f), true);
    assert.equal(matchesFilters(delivered, f), false);
  });

  void it('toggleFilter marca y desmarca', () => {
    assert.deepEqual(toggleFilter([], 'PAID_MP'), ['PAID_MP']);
    assert.deepEqual(toggleFilter(['PAID_MP', 'PENDING'], 'PAID_MP'), ['PENDING']);
  });
});
