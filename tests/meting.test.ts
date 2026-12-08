import assert from 'node:assert/strict';
import { test } from 'node:test';
import { magMeten, klikSoort, metingHosts, vitalPad } from '../lib/meting.ts';

const basis = { host: 'specified.be', inFrame: false, vensterNaam: '', webdriver: false, uitgesloten: false, hosts: ['specified.be', 'www.specified.be'] };

test('magMeten sluit beheer, bots, team en testhosts uit', () => {
  assert.equal(magMeten(basis), true);
  assert.equal(magMeten({ ...basis, host: 'WWW.specified.be' }), true);
  assert.equal(magMeten({ ...basis, inFrame: true }), false);
  assert.equal(magMeten({ ...basis, vensterNaam: 'specified-revisie' }), false);
  assert.equal(magMeten({ ...basis, webdriver: true }), false);
  assert.equal(magMeten({ ...basis, uitgesloten: true }), false);
  assert.equal(magMeten({ ...basis, host: 'specified-website.vercel.app' }), false);
});

test('metingHosts leest de lijst of valt terug op het domein', () => {
  assert.deepEqual(metingHosts(undefined), ['specified.be', 'www.specified.be']);
  assert.deepEqual(metingHosts(' localhost , Specified-website.vercel.app '), ['localhost', 'specified-website.vercel.app']);
});

test('klikSoort herkent contact- en sollicitatieklikken', () => {
  assert.equal(klikSoort({ href: 'tel:+3234567890', dataMeet: null }), 'telefoon');
  assert.equal(klikSoort({ href: 'mailto:info@specified.be', dataMeet: null }), 'email');
  assert.equal(klikSoort({ href: 'https://www.linkedin.com/company/x', dataMeet: null }), 'linkedin');
  assert.equal(klikSoort({ href: '#solliciteer', dataMeet: null }), 'solliciteer');
  assert.equal(klikSoort({ href: '/open-sollicitatie', dataMeet: null }), 'formulier_open');
  assert.equal(klikSoort({ href: '/en/open-application', dataMeet: null }), 'formulier_open');
  assert.equal(klikSoort({ href: '/en/contact', dataMeet: null }), 'formulier_open');
  assert.equal(klikSoort({ href: '/blog', dataMeet: null }), null);
  assert.equal(klikSoort({ href: '/blog', dataMeet: 'solliciteer' }), 'solliciteer');
  assert.equal(klikSoort({ href: '/blog', dataMeet: 'hack' }), null);
});

test('vitalPad neemt het pad van de navigatie waar de meting bij hoort', () => {
  assert.equal(vitalPad('https://www.specified.be/vacatures?utm_source=x#top', '/blog'), '/vacatures');
  assert.equal(vitalPad(undefined, '/blog'), '/blog');
  assert.equal(vitalPad('geen url', '/blog'), '/blog');
});
