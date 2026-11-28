import assert from 'node:assert/strict';
import { test } from 'node:test';
import { revisiePad, revisieInvoer } from '../lib/revisies.ts';

test('alleen lokale websitepaden worden aanvaard', () => {
  for (const pad of ['/', '/voor-bedrijven#sectoren', '/en/for-companies', '/vacatures?regio=Antwerpen']) assert.equal(revisiePad(pad), pad);
  for (const pad of ['https://evil.be', '//evil.be', '/\\evil.be', '/ pad', 'javascript:alert(1)', '/\n/evil.be']) assert.equal(revisiePad(pad), null);
});

test('revisievelden worden op lengte en toegelaten keuzes gecontroleerd', () => {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ titel: 'Correctie', beschrijving: 'Nieuwe tekst', pagina: '/', prioriteit: 'normaal', apparaat: 'alle' })) fd.set(k, v);
  assert.deepEqual(revisieInvoer(fd).velden, {});
  fd.set('titel', 'x'.repeat(161));
  fd.set('prioriteit', 'admin');
  fd.set('apparaat', 'onbekend');
  fd.set('beschrijving', ' ');
  assert.deepEqual(Object.keys(revisieInvoer(fd).velden).sort(), ['apparaat', 'beschrijving', 'prioriteit', 'titel']);
});

test('een aangeklikte plek wordt gecontroleerd en anders genegeerd', async () => {
  const { revisiePunt, titelUit, apparaatVoor } = await import('../lib/revisies.ts');
  const fd = new FormData();
  for (const [k, v] of Object.entries({ breedte: '390', punt_x: '42.5', punt_y: '1880', anker: '[data-bewerk="hero.titel"]@0', anker_x: '0.25', anker_y: '0.5', doel_tekst: '  We   engineer ' })) fd.set(k, v);
  assert.deepEqual(revisiePunt(fd), { breedte: 390, punt_x: 42.5, punt_y: 1880, anker: '[data-bewerk="hero.titel"]@0', anker_x: 0.25, anker_y: 0.5, doel_tekst: 'We engineer' });
  fd.set('anker_x', '2');
  assert.equal(revisiePunt(fd)?.anker, null);
  fd.set('punt_x', '101');
  assert.equal(revisiePunt(fd), null);
  assert.equal(revisiePunt(new FormData()), null);
  assert.equal(titelUit('\n  Knop is te klein\nmeer uitleg'), 'Knop is te klein');
  assert.equal(titelUit('x'.repeat(200)).length, 90);
  assert.deepEqual([apparaatVoor(390), apparaatVoor(820), apparaatVoor(1440)], ['mobiel', 'tablet', 'desktop']);
});

test('paginasleutel negeert #sectie, slash op het einde en de cachebreker', async () => {
  const { paginaSleutel } = await import('../lib/revisies.ts');
  assert.equal(paginaSleutel('/voor-bedrijven?v=abc'), '/voor-bedrijven');
  assert.equal(paginaSleutel('/voor-bedrijven/#sectoren'), '/voor-bedrijven');
  assert.equal(paginaSleutel('/vacatures?regio=Gent&v=x'), '/vacatures?regio=Gent');
  assert.equal(paginaSleutel('/'), '/');
});
