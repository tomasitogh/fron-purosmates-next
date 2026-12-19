import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  engravingDownloadName,
  engravingPngName,
  engravingRasterUrl,
  engravingBaseName,
  engravingSvgName,
  isSvgEngraving,
} from '../lib/engravings.ts';

void describe('diseños de grabado del pedido', () => {
  void it('el nombre de descarga dice pedido, mate y extensión', () => {
    const url = 'https://res.cloudinary.com/demo/image/upload/v1/products/engravings/abc.svg';
    assert.equal(engravingDownloadName(42, { position: 2, url }), 'grabado-pedido-42-mate-2.svg');
    assert.equal(
      engravingDownloadName(7, { position: 1, url: 'https://res.cloudinary.com/d/x/foto.PNG?v=1' }),
      'grabado-pedido-7-mate-1.png'
    );
  });

  void it('el SVG para la grabadora se llama como el pedido y el mate', () => {
    const url = 'https://res.cloudinary.com/demo/image/upload/v1/a.png';
    assert.equal(engravingSvgName(42, { position: 2, url }), 'grabado-pedido-42-mate-2.svg');
  });

  void it('arma nombres de archivo sin tildes ni símbolos', () => {
    assert.equal(engravingBaseName('Diseño 1 · Virola'), 'Diseno-1-Virola');
    assert.equal(engravingBaseName('foto mía.PNG'), 'foto-mia');
    assert.equal(engravingBaseName('···'), 'grabado');
  });
});

void describe('grabados en PNG para el celular', () => {
  const svg = 'https://res.cloudinary.com/demo/image/upload/v1/products/engravings/abc.svg';
  const heic = 'https://res.cloudinary.com/demo/image/upload/v1/products/engravings/foto.HEIC';

  void it('el PNG se llama como el pedido y el mate', () => {
    assert.equal(engravingPngName(42, { position: 3, url: svg }), 'grabado-pedido-42-mate-3.png');
  });

  void it('reconoce los SVG por la extensión', () => {
    assert.equal(isSvgEngraving(svg), true);
    assert.equal(isSvgEngraving(`${svg}?v=2`), true);
    assert.equal(isSvgEngraving(heic), false);
  });

  void it('las fotos se piden convertidas y achicadas a Cloudinary', () => {
    assert.equal(
      engravingRasterUrl(heic, 'png', 2048),
      'https://res.cloudinary.com/demo/image/upload/f_png,c_limit,w_2048,h_2048/v1/products/engravings/foto.HEIC'
    );
  });

  void it('los SVG quedan tal cual para no perder las tipografías', () => {
    assert.equal(engravingRasterUrl(svg, 'png', 2048), svg);
  });
});
