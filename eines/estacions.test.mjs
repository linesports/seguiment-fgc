// Proves de functions/estacions.js (la funció pública que dona l'estat de les estacions a la web).
//   node --test eines/estacions.test.mjs
// Sense xarxa: GitHub i la font es fan de mentida.
import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { normalitza } from './captura.mjs';
import { estat, deFont, deCaptura, fitxersTar, ESTACIONS, onRequest } from '../functions/estacions.js';

const parte = (nom, oberta, km, pistes, quan, cremallera = -1) => ({ success: true, data: { station_name: nom, is_open: oberta, open_status: oberta ? 'open' : 'closed', valldenuria_cremallera: cremallera, kilometers: { open: km, total: 50 }, skislopes: { stats: { open: pistes, total: 40 } }, updated: quan } });
const captura = (oberta, km, pistes, extra = {}) => ({ oberta, km_oberts: km, km_total: 50, pistes_obertes: pistes, pistes_total: 40, font: 'x', ...extra });

/** Un tar.gz com el que dona GitHub: una carpeta amb el nom del commit i captures/<dia>.json a dins. */
function arxiu(fitxers) {
  const blocs = [];
  const cap = (nom, mida, tipus) => {
    const b = Buffer.alloc(512);
    b.write(nom, 0, 100, 'utf8');
    b.write('0000644\0', 100); b.write('0000000\0', 108); b.write('0000000\0', 116);
    b.write(mida.toString(8).padStart(11, '0') + '\0', 124);
    b.write('00000000000\0', 136);
    b.write(tipus, 156);
    b.write('ustar\0' + '00', 257);
    return b;
  };
  blocs.push(cap('pax_global_header', 52, 'g'), Buffer.alloc(512, 0x20));
  blocs.push(cap('linesports-seguiment-fgc-abc123/', 0, '5'));
  for (const [nom, text] of Object.entries(fitxers)) {
    const d = Buffer.from(text, 'utf8');
    blocs.push(cap(`linesports-seguiment-fgc-abc123/${nom}`, d.length, '0'), d, Buffer.alloc((512 - (d.length % 512)) % 512));
  }
  blocs.push(Buffer.alloc(1024));
  return zlib.gzipSync(Buffer.concat(blocs));
}

/** Un «fetch» de mentida: l'arxiu de captures i el parte de cada estació. */
function xarxa({ captures, font = {}, github = 200 }) {
  const peticions = [];
  const baixa = async (adreca) => {
    const u = String(adreca);
    peticions.push(u);
    if (u.includes('api.github.com')) return github === 200 ? new Response(arxiu(Object.fromEntries(Object.entries(captures).map(([d, e]) => [`captures/${d}.json`, typeof e === 'string' ? e : JSON.stringify({ data: d, estacions: e })])))) : new Response('no', { status: github });
    const id = Number(/stations\/(\d+)\//.exec(u)[1]);
    const k = Object.keys(ESTACIONS).find((x) => ESTACIONS[x].id === id);
    if (!(k in font)) return new Response('no', { status: 500 });
    return new Response(JSON.stringify(font[k]));
  };
  return { baixa, peticions };
}
const totes = (fn) => Object.fromEntries(Object.keys(ESTACIONS).map((k) => [k, fn(k)]));
const MIGDIA = new Date('2026-12-21T11:00:00Z'); // les 12 a Madrid

test('llegeix l’arxiu tar de GitHub i només en treu els fitxers', () => {
  const b = new Uint8Array(zlib.gunzipSync(arxiu({ 'captures/2026-12-20.json': '{"a":1}', 'README.md': 'hola' })));
  const f = [...fitxersTar(b)];
  assert.deepEqual(f.map((x) => x.nom), ['linesports-seguiment-fgc-abc123/captures/2026-12-20.json', 'linesports-seguiment-fgc-abc123/README.md']);
  assert.equal(new TextDecoder().decode(f[0].dades), '{"a":1}');
});

test('amb la captura d’avui feta, no es demana res a la font', async () => {
  const avui = totes((k) => captura(true, 12, 6, k === 'vall-de-nuria' ? { cremallera: true } : {}));
  const x = xarxa({ captures: { '2026-12-20': totes(() => captura(true, 10, 5)), '2026-12-21': avui } });
  const r = await estat({}, MIGDIA, x.baixa);
  assert.equal(x.peticions.length, 1);
  assert.equal(r.avui, '2026-12-21');
  assert.deepEqual(r.directe, []);
  assert.deepEqual(r.dies['2026-12-21']['la-molina'], { oberta: true, km: 12, pistes: 6 });
});

test('sense captura d’avui, el parte es llegeix a la font i només val si és d’avui', async () => {
  const font = totes((k) => parte(ESTACIONS[k].nom, true, 9, 4, '21/12/2026 08:10'));
  font.espot = parte('Espot', true, 9, 4, '20/12/2026 08:10'); // encara el d'ahir
  delete font.vallter; // la font falla
  const x = xarxa({ captures: { '2026-12-20': totes(() => captura(false, 0, 0)) }, font });
  const r = await estat({}, MIGDIA, x.baixa);
  assert.equal(x.peticions.length, 7);
  assert.deepEqual(r.directe, ['boi-taull', 'la-molina', 'port-aine', 'vall-de-nuria']);
  assert.equal(r.dies['2026-12-21'].espot, undefined);
  assert.equal(r.dies['2026-12-21'].vallter, undefined);
  assert.deepEqual(r.dies['2026-12-20'].espot, { oberta: false, km: 0, pistes: 0 });
});

test('abans de les 8 no es demana el parte: la font encara dona el d’ahir', async () => {
  const x = xarxa({ captures: { '2026-12-20': totes(() => captura(true, 10, 5)) } });
  const r = await estat({}, new Date('2026-12-21T05:30:00Z'), x.baixa);
  assert.equal(x.peticions.length, 1);
  assert.equal(r.dies['2026-12-21'], undefined);
});

test('una captura d’avui amb avís (parte d’un altre dia) es torna a demanar, i si la font falla es queda', async () => {
  const avui = totes(() => captura(true, 10, 5));
  avui.espot = captura(true, 3, 2, { avis: 'El parte de la font és del 20/12/2026, no d’avui.' });
  avui['port-aine'] = captura(true, 4, 3, { avis: 'El parte de la font és del 20/12/2026, no d’avui.' });
  const x = xarxa({ captures: { '2026-12-21': avui }, font: { espot: parte('Espot', false, 0, 0, '21/12/2026 08:30') } });
  const r = await estat({}, MIGDIA, x.baixa);
  assert.deepEqual(r.directe, ['espot']);
  assert.deepEqual(r.dies['2026-12-21'].espot, { oberta: false, km: 0, pistes: 0 });
  assert.deepEqual(r.dies['2026-12-21']['port-aine'], { oberta: true, km: 4, pistes: 3 });
});

test('una estació amb error o un fitxer mal escrit no donen cap valor; els dies vells i els futurs no surten', async () => {
  const dia = totes(() => captura(true, 10, 5));
  dia.vallter = { oberta: null, km_oberts: null, pistes_obertes: null, font: 'x', error: 'La font ha respost 500.' };
  const x = xarxa({ captures: { '2026-12-19': dia, '2026-12-18': '{ mal escrit', '2026-09-01': totes(() => captura(true, 1, 1)), '2026-12-25': totes(() => captura(true, 1, 1)), '2026-12-21': totes(() => captura(true, 1, 1)) } });
  const r = await estat({}, MIGDIA, x.baixa);
  assert.deepEqual(Object.keys(r.dies), ['2026-12-19', '2026-12-21']);
  assert.equal(r.dies['2026-12-19'].vallter, undefined);
  assert.equal(Object.keys(r.dies['2026-12-19']).length, 5);
});

test('si GitHub falla, la funció respon 503 sense memòria cau i no dona res a mitges', async () => {
  const bo = globalThis.fetch;
  globalThis.fetch = xarxa({ captures: {}, github: 500 }).baixa;
  try {
    const r = await onRequest({ request: new Request('https://exemple.test/estacions'), env: {}, waitUntil() {} });
    assert.equal(r.status, 503);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.deepEqual(Object.keys(await r.json()), ['error']);
    const p = await onRequest({ request: new Request('https://exemple.test/estacions', { method: 'POST' }), env: {}, waitUntil() {} });
    assert.equal(p.status, 405);
  } finally { globalThis.fetch = bo; }
});

test('la clau de GitHub només va a GitHub, mai a la font', async () => {
  const vist = [];
  const x = xarxa({ captures: { '2026-12-20': totes(() => captura(true, 1, 1)) }, font: totes((k) => parte(ESTACIONS[k].nom, true, 1, 1, '21/12/2026 08:10')) });
  await estat({ GITHUB_TOKEN: 'secret-de-prova' }, MIGDIA, (u, o) => { vist.push([String(u), (o.headers || {}).Authorization]); return x.baixa(u); });
  assert.equal(vist.filter(([u, a]) => u.includes('api.github.com') && a === 'Bearer secret-de-prova').length, 1);
  assert.equal(vist.filter(([u, a]) => !u.includes('api.github.com') && a).length, 0);
});

test('Vall de Núria: el Cremallera surt de la captura i, si la d’avui no en diu res, de la font', async () => {
  const ahir = totes(() => captura(true, 10, 5));
  ahir['vall-de-nuria'] = captura(true, 0, 0, { cremallera: false });
  const avui = totes(() => captura(true, 10, 5)); // captura d'avui feta abans de desar el Cremallera
  const x = xarxa({ captures: { '2026-12-20': ahir, '2026-12-21': avui }, font: { 'vall-de-nuria': parte('Vall de Núria', true, 0, 0, '21/12/2026 08:24', 1) } });
  const r = await estat({}, MIGDIA, x.baixa);
  assert.deepEqual(r.dies['2026-12-20']['vall-de-nuria'], { oberta: true, km: 0, pistes: 0, cremallera: false });
  assert.deepEqual(r.dies['2026-12-21']['vall-de-nuria'], { oberta: true, km: 10, pistes: 5, cremallera: true }); // la captura mana; només s'hi afegeix el Cremallera
  assert.equal(r.dies['2026-12-21']['la-molina'].cremallera, undefined);
  assert.deepEqual(r.directe, ['vall-de-nuria']);
  assert.equal(x.peticions.length, 2);
  // amb el Cremallera ja a la captura d'avui no es demana res
  avui['vall-de-nuria'] = captura(true, 0, 0, { cremallera: true });
  const y = xarxa({ captures: { '2026-12-21': avui } });
  await estat({}, MIGDIA, y.baixa);
  assert.equal(y.peticions.length, 1);
});

test('amb una clau caducada es torna a provar sense clau', async () => {
  const x = xarxa({ captures: { '2026-12-21': totes((k) => captura(true, 1, 1, k === 'vall-de-nuria' ? { cremallera: true } : {})) } });
  const vist = [];
  const r = await estat({ GITHUB_TOKEN: 'caducada' }, MIGDIA, (u, o) => { const a = (o.headers || {}).Authorization; vist.push(a || ''); return a ? new Response('no', { status: 401 }) : x.baixa(u); });
  assert.deepEqual(vist, ['Bearer caducada', '']);
  assert.equal(Object.keys(r.dies).length, 1);
});

test('llegeix la font amb el mateix criteri que la captura diària', () => {
  const casos = [
    parte('Boí Taüll', true, 14, 11, '21/12/2026 08:00'),
    parte('Vallter', false, 0, 0, '21/12/2026 08:16'),
    parte('Boí Taüll', true, 0, 0, '21/12/2026 08:24', 1), // amb Cremallera (com Vall de Núria)
    parte('Boí Taüll', true, 3, 2, '21/12/2026 08:24', 0),
    parte('Una altra', true, 1, 1, '21/12/2026 08:00'), // la font respon per una altra estació
    { success: false },
    { success: true, data: { station_name: 'Boí Taüll', is_open: 'si' } },
    { success: true, data: { station_name: 'Boí Taüll', is_open: true, kilometers: { open: 60, total: 50 }, skislopes: { stats: { open: 1, total: 2 } }, updated: '21/12/2026 08:00' } },
    { success: true, data: { station_name: 'Boí Taüll', is_open: true, kilometers: { open: 6, total: 50 }, skislopes: { stats: { open: 1.5, total: 2 } }, updated: '21/12/2026 08:00' } },
  ];
  for (const c of casos) {
    const nom = c.data && c.data.station_name === 'Vallter' ? 'Vallter' : 'Boí Taüll';
    const a = deCaptura(normalitza(c, { nom, font: 'x', data: '2026-12-21' }));
    assert.deepEqual(deFont(c, nom, '2026-12-21'), a, JSON.stringify(c).slice(0, 80));
  }
});
