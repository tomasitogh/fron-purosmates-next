import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePostalCode,
  shippingLineLabel,
  shippingOrderFields,
  totalWithShipping,
  validateShipping,
  type ShippingAgency,
  type ShippingForm,
  type ShippingOption,
} from '../lib/shipping.ts';

const home: ShippingOption = {
  method: 'CORREO_HOME',
  label: 'Envío a domicilio',
  description: '',
  price: 5481,
  requiresAgency: false,
  quoteToken: 'tok-home',
};
const branch: ShippingOption = {
  ...home,
  method: 'CORREO_BRANCH',
  price: 4481,
  requiresAgency: true,
  quoteToken: 'tok-branch',
};
const local: ShippingOption = { ...home, method: 'LOCAL_COURIER', price: null, quoteToken: null };

const form: ShippingForm = {
  provinceCode: 'B',
  postalCode: 'B1842ZAB',
  city: 'Monte Grande',
  streetName: 'Vicente Lopez',
  streetNumber: '448',
  floorApartment: '1 D',
};
const agency: ShippingAgency = {
  code: 'B0107',
  name: 'Monte Grande',
  address: 'Vicente Lopez 448',
  city: 'Esteban Echeverria',
  postalCode: 'B1842ZAB',
};

void describe('envío en el checkout', () => {
  void it('suma el envío cotizado al total; moto/auto no suma (se coordina aparte)', () => {
    assert.equal(totalWithShipping(20000, home), 25481);
    assert.equal(totalWithShipping(20000, local), 20000);
    assert.equal(totalWithShipping(20000, null), 20000);
  });

  void it('muestra el renglón de envío según la opción', () => {
    assert.equal(shippingLineLabel(null), 'A calcular');
    assert.equal(shippingLineLabel(local), 'A coordinar');
    assert.match(shippingLineLabel(home), /^\$5\.481$/);
  });

  void it('normaliza el código postal a 4 números', () => {
    assert.equal(normalizePostalCode('C1425ABC'), '1425');
    assert.equal(normalizePostalCode(' 5000 '), '5000');
    assert.equal(normalizePostalCode('12'), null);
  });

  void it('exige opción, dirección para domicilio y sucursal para retiro', () => {
    assert.equal(validateShipping(form, home, null), null);
    assert.match(validateShipping(form, null, null) ?? '', /Calculá el envío/);
    assert.match(
      validateShipping({ ...form, streetNumber: '' }, home, null) ?? '',
      /calle y número/
    );
    assert.match(
      validateShipping({ ...form, postalCode: 'abc' }, home, null) ?? '',
      /código postal/
    );
    assert.match(validateShipping(form, branch, null) ?? '', /sucursal/);
    assert.equal(validateShipping({ ...form, streetName: '' }, branch, agency), null);
  });

  void it('arma los campos de la orden: domicilio manda dirección y token', () => {
    const fields = shippingOrderFields(form, home, null);
    assert.equal(fields.shippingMethod, 'CORREO_HOME');
    assert.equal(fields.shippingQuoteToken, 'tok-home');
    assert.equal(fields.postalCode, '1842');
    assert.equal(fields.address, 'Vicente Lopez 448');
    assert.equal(fields.agencyCode, undefined);
  });

  void it('arma los campos de la orden: sucursal manda la sucursal y no la calle', () => {
    const fields = shippingOrderFields(form, branch, agency);
    assert.equal(fields.agencyCode, 'B0107');
    assert.equal(fields.streetName, undefined);
    assert.equal(fields.city, 'Esteban Echeverria');
  });

  void it('moto/auto no manda token de cotización', () => {
    assert.equal(shippingOrderFields(form, local, null).shippingQuoteToken, undefined);
  });
});
