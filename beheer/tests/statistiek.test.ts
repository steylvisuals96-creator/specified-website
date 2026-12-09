import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kanaalVan } from '../lib/statistiek/kanaal.ts';
import { isBot, toestelVan } from '../lib/statistiek/toestel.ts';
import { periodeVan, deel } from '../lib/statistiek/periode.ts';
import { totalenVan, verschilTekst, perPipeline, vitalOordeel } from '../lib/statistiek/reken.ts';
import { utmLink } from '../lib/statistiek/utm.ts';

const k = (o: { verwijzerHost?: string | null; utmSource?: string | null; utmMedium?: string | null }) =>
  kanaalVan({ verwijzerHost: o.verwijzerHost ?? null, utmSource: o.utmSource ?? null, utmMedium: o.utmMedium ?? null, eigenHost: 'specified.be' });

test('kanaal volgt uit verwijzer en UTM', () => {
  assert.equal(k({ verwijzerHost: 'www.google.be' }), 'google');
  assert.equal(k({ verwijzerHost: 'lnkd.in' }), 'linkedin');
  assert.equal(k({ verwijzerHost: 'be.indeed.com' }), 'vacaturesite');
  assert.equal(k({ verwijzerHost: null }), 'rechtstreeks');
  assert.equal(k({ verwijzerHost: 'specified.be' }), 'rechtstreeks');
  assert.equal(k({ verwijzerHost: 'www.specified.be' }), 'rechtstreeks');
  assert.equal(k({ verwijzerHost: 'www.google.be', utmSource: 'linkedin' }), 'linkedin');
  assert.equal(k({ utmSource: 'stepstone' }), 'vacaturesite');
  assert.equal(k({ utmSource: 'nieuwsbrief' }), 'campagne');
  assert.equal(k({ verwijzerHost: 'example.org' }), 'andere');
});

test('bots en toestellen worden herkend', () => {
  assert.equal(isBot('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), true);
  assert.equal(isBot('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/120.0 Safari/537.36'), true);
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
  assert.equal(isBot(iphone), false);
  assert.equal(isBot(''), true);
  assert.equal(toestelVan(iphone), 'mobiel');
  assert.equal(toestelVan('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'), 'tablet');
  assert.equal(toestelVan('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15'), 'desktop');
});

test('periodes lopen in Brusselse dagen, tot inbegrepen', () => {
  const p = periodeVan('7d', new Date('2026-12-08T23:30:00Z'));
  assert.equal(p.sleutel, '7d');
  assert.equal(p.tot, '2026-12-09');
  assert.equal(p.van, '2026-12-03');
  assert.equal(p.vorigeTot, '2026-12-02');
  assert.equal(p.vorigeVan, '2026-11-26');
  assert.equal(periodeVan('bogus', new Date('2026-12-08T10:00:00Z')).sleutel, '30d');
  const j = periodeVan('12m', new Date('2026-12-08T10:00:00Z'));
  assert.equal(j.van, '2025-12-09');
  assert.equal(j.vorigeTot, '2025-12-08');
});

test('YTD wisselt op Brusselse nieuwjaarsdag en vergelijkt met dezelfde periode vorig jaar', () => {
  assert.deepEqual(periodeVan('ytd', new Date('2026-12-31T23:30:00Z')), {
    sleutel: 'ytd', van: '2027-01-01', tot: '2027-01-01',
    vorigeVan: '2026-01-01', vorigeTot: '2026-01-01',
  });
  const schrikkel = periodeVan('ytd', new Date('2024-02-29T10:00:00Z'));
  assert.equal(schrikkel.van, '2024-01-01');
  assert.equal(schrikkel.vorigeTot, '2023-02-28');
});

test('eigen periode gebruikt beide datums inclusief en vergelijkt met evenveel voorafgaande dagen', () => {
  const nu = new Date('2026-12-09T10:00:00Z');
  assert.deepEqual(periodeVan('eigen', nu, { van: '2026-10-24', tot: '2026-10-26' }), {
    sleutel: 'eigen', van: '2026-10-24', tot: '2026-10-26',
    vorigeVan: '2026-10-21', vorigeTot: '2026-10-23',
  });
  assert.equal(periodeVan('eigen', nu, { van: '2026-12-09', tot: '2026-12-09' }).vorigeTot, '2026-12-08');
  assert.equal(periodeVan('eigen', nu, { van: '2025-12-09', tot: '2026-12-09' }).sleutel, 'eigen');
});

test('eigen periode verwerpt ongeldige, omgekeerde, toekomstige en te lange bereiken', () => {
  const nu = new Date('2026-12-09T10:00:00Z');
  for (const [van, tot] of [
    ['2026-02-30', '2026-03-01'],
    ['2026-03-01', '2026-02-01'],
    ['2026-12-01', '2026-12-10'],
    ['2025-12-08', '2026-12-09'],
    [undefined, '2026-12-01'],
    [['2026-12-01', '2026-12-02'], '2026-12-03'],
  ] as const) {
    assert.equal(periodeVan('eigen', nu, { van, tot }).sleutel, '30d');
  }
});

test('deel geeft null bij noemer 0', () => {
  assert.equal(deel(3, 0), null);
  assert.equal(deel(1, 4), 0.25);
});

test('UTM-link krijgt bron, medium en campagne', () => {
  const l = utmLink('https://specified.be/vacatures/plc-engineer', 'linkedin', 'plc-engineer');
  assert.ok(l.includes('utm_source=linkedin&utm_medium=social&utm_campaign=plc-engineer'), l);
  const m = new URL(utmLink('https://specified.be/blog/x?taal=en', 'mail', 'x'));
  assert.equal(m.searchParams.get('taal'), 'en');
  assert.equal(m.searchParams.get('utm_medium'), 'email');
});

import { leesMelding, herkomstVoorLead } from '../lib/statistiek/melding.ts';

test('leesMelding aanvaardt alleen geldige meldingen', () => {
  const w = leesMelding({ soort: 'weergave', pad: '/vacatures/plc-engineer', taal: 'nl', verwijzer: 'https://www.linkedin.com/feed/?x=1', utm: { source: 'linkedin', medium: 'social', campaign: 'plc' } });
  assert.deepEqual(w, { soort: 'weergave', pad: '/vacatures/plc-engineer', taal: 'nl', verwijzer: 'www.linkedin.com', utm: { source: 'linkedin', medium: 'social', campaign: 'plc' } });
  assert.equal(leesMelding({ soort: 'weergave', pad: '//evil.be', taal: 'nl', verwijzer: null, utm: {} }), null);
  assert.equal(leesMelding({ soort: 'weergave', pad: '/' + 'a'.repeat(300), taal: 'nl', verwijzer: null, utm: {} }), null);
  assert.equal(leesMelding({ soort: 'weergave', pad: '/x?naam=jan', taal: 'nl', verwijzer: null, utm: {} })?.pad, '/x');
  assert.equal(leesMelding({ soort: 'drop', pad: '/' }), null);
  assert.equal(leesMelding({ soort: 'weergave', pad: '/', taal: 'fr', verwijzer: null, utm: {} }), null);
  assert.equal(leesMelding({ soort: 'weergave', pad: '/', taal: 'nl', verwijzer: 'geen url', utm: { source: 'x'.repeat(101) } }), null);
  assert.equal(leesMelding({ soort: 'vital', naam: 'LCP', waarde: Number.NaN, pad: '/' }), null);
  assert.equal(leesMelding({ soort: 'vital', naam: 'LCP', waarde: 1234.5, pad: '/' })?.soort, 'vital');
  assert.equal(leesMelding({ soort: 'klik', klik: 'telefoon', pad: '/contact' })?.soort, 'klik');
  assert.equal(leesMelding({ soort: 'klik', klik: 'hack', pad: '/contact' }), null);
  assert.equal(leesMelding(null), null);
});

test('herkomstVoorLead: zonder bezoek onbekend, anders overgenomen', () => {
  assert.deepEqual(herkomstVoorLead(null), {
    herkomst_kanaal: 'onbekend', utm_source: null, utm_medium: null, utm_campaign: null, herkomst_verwijzer: null, herkomst_landingspagina: null,
  });
  assert.deepEqual(
    herkomstVoorLead({ kanaal: 'linkedin', utm_source: 'linkedin', utm_medium: 'social', utm_campaign: 'plc-engineer', verwijzer: 'lnkd.in', pad: '/vacatures/plc-engineer' }),
    { herkomst_kanaal: 'linkedin', utm_source: 'linkedin', utm_medium: 'social', utm_campaign: 'plc-engineer', herkomst_verwijzer: 'lnkd.in', herkomst_landingspagina: '/vacatures/plc-engineer' },
  );
  assert.equal(herkomstVoorLead({ kanaal: null, utm_source: null, utm_medium: null, utm_campaign: null, verwijzer: null, pad: '/' }).herkomst_kanaal, 'onbekend');
});

test('totalenVan telt bezoekers per dag op en splitst leads per pipeline', () => {
  const reeks = [
    { dag: '2026-12-01', bezoekers: 3, weergaven: 7, nieuweLeads: 1 },
    { dag: '2026-12-02', bezoekers: 2, weergaven: 4, nieuweLeads: 0 },
  ];
  const leads = [
    { sleutel: 'website', pipeline: 'bedrijf', nieuw: 2, gewonnen: 0 },
    { sleutel: 'zelf', pipeline: 'bedrijf', nieuw: 1, gewonnen: 1 },
    { sleutel: 'website', pipeline: 'kandidaat', nieuw: 4, gewonnen: 0 },
  ];
  assert.deepEqual(totalenVan(reeks, leads), { bezoekers: 5, weergaven: 11, bedrijfsleads: 3, kandidaten: 4 });
  assert.deepEqual(totalenVan([], []), { bezoekers: 0, weergaven: 0, bedrijfsleads: 0, kandidaten: 0 });
});

test('verschilTekst: procent, nieuw of gelijk', () => {
  assert.deepEqual(verschilTekst(150, 100), { tekst: '+50%', richting: 'op' });
  assert.deepEqual(verschilTekst(75, 100), { tekst: '−25%', richting: 'neer' });
  assert.deepEqual(verschilTekst(100, 100), { tekst: '0%', richting: 'gelijk' });
  assert.deepEqual(verschilTekst(4, 0), { tekst: 'nieuw', richting: 'op' });
  assert.deepEqual(verschilTekst(0, 0), { tekst: '–', richting: 'gelijk' });
});

test('perPipeline zet leadrijen om naar bedrijven en kandidaten per sleutel, grootste eerst', () => {
  const rijen = [
    { sleutel: 'website', pipeline: 'kandidaat', nieuw: 3, gewonnen: 1 },
    { sleutel: 'zelf', pipeline: 'bedrijf', nieuw: 1, gewonnen: 0 },
    { sleutel: 'website', pipeline: 'bedrijf', nieuw: 2, gewonnen: 2 },
  ];
  assert.deepEqual(perPipeline(rijen), [
    { sleutel: 'website', bedrijf: 2, kandidaat: 3, gewonnen: 3 },
    { sleutel: 'zelf', bedrijf: 1, kandidaat: 0, gewonnen: 0 },
  ]);
  assert.deepEqual(perPipeline([]), []);
});

test('vitalOordeel volgt de grenzen van Google (grens zelf telt als de betere kant)', () => {
  assert.equal(vitalOordeel('LCP', 2500), 'goed');
  assert.equal(vitalOordeel('LCP', 2501), 'matig');
  assert.equal(vitalOordeel('LCP', 4001), 'slecht');
  assert.equal(vitalOordeel('INP', 200), 'goed');
  assert.equal(vitalOordeel('INP', 500), 'matig');
  assert.equal(vitalOordeel('INP', 501), 'slecht');
  assert.equal(vitalOordeel('CLS', 0.1), 'goed');
  assert.equal(vitalOordeel('CLS', 0.25), 'matig');
  assert.equal(vitalOordeel('CLS', 0.3), 'slecht');
  assert.equal(vitalOordeel('TTFB', 100), null);
});
