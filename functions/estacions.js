/* Estat de les estacions per a la web del client (Cloudflare Pages Function): GET /estacions.
   Pública i només de lectura: no demana sessió, no rep cap dada i no escriu enlloc. És fora de /api/*, que és darrere
   de Cloudflare Access; la web del client no té sessió.

   Què torna: { avui, generat, dies: { <AAAA-MM-DD>: { <estació>: { oberta, km, pistes[, cremallera] } } }, directe: [<estació>…] }
     · cremallera (cert o fals) només hi és a Vall de Núria: si el Cremallera funciona aquell dia.
     · dies: les captures diàries dels darrers DIES dies (branca «captures» del repositori, les escriu eines/captura.mjs).
       Una estació que aquell dia va fallar no hi surt: mai no s'inventa cap valor.
     · Si avui encara no hi ha captura d'alguna estació (el cron de GitHub arriba amb hores de retard), es demana el parte
       a la mateixa font, api.pirineu365.cat, i només s'accepta si és el d'avui. Les estacions llegides així són a «directe».
   Amb això la web compta els dies oberts del període i ensenya els km i les pistes del darrer dia (js/nucli.js: resumViu).

   Si les captures no es poden llegir, respon 503 i la web es queda amb el que hi ha publicat: mai mitja resposta,
   perquè amb només el dia d'avui els dies oberts sortirien malament.

   Cost: una petició a GitHub (l'arxiu de la branca, d'un sol cop) i, com a molt, sis a la font. La resposta es desa
   MEMORIA segons a la memòria cau de Cloudflare amb una adreça fixa: afegir-hi paràmetres no la salta.

   Variables (les mateixes de functions/api/github): GITHUB_OWNER, GITHUB_REPO i GITHUB_TOKEN (cal si el repositori és
   privat; si és públic també funciona sense). La clau no surt mai d'aquí. */

const GITHUB = 'https://api.github.com';
const FONT = 'https://api.pirineu365.cat/api/v1/web/stations';
const AGENT = 'estat-estacions/1.0';
const DIES = 62; // quants dies enrere es tornen (una quinzena i el marge fins que es publica la següent)
const MEMORIA = 900; // segons
const MIDA_MAXIMA = 8 * 1024 * 1024; // de l'arxiu de la branca, ja descomprimit

/** Clau de comu.json → identificador a la font i nom que n'esperem. Les mateixes que eines/captura.mjs. */
export const ESTACIONS = {
  'boi-taull': { id: 20, nom: 'Boí Taüll' },
  espot: { id: 18, nom: 'Espot' },
  'port-aine': { id: 19, nom: 'Port Ainé' },
  'la-molina': { id: 15, nom: 'La Molina' },
  'vall-de-nuria': { id: 16, nom: 'Vall de Núria', cremallera: true },
  vallter: { id: 17, nom: 'Vallter' },
};

const esData = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const esRecompte = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const pla = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const espera = (ms) => (typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? { signal: AbortSignal.timeout(ms) } : {});

/** La data (AAAA-MM-DD) i l'hora (0–23) d'ara a Europe/Madrid, que és la del parte. */
export function araMadrid(ara = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(ara).map((x) => [x.type, x.value]));
  return { avui: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour) % 24 };
}
const diaAbans = (data, n) => new Date(Date.parse(`${data}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10);

/** El registre d'una estació tal com el desa la captura → el que es dona a la web. Null si no és una dada bona. */
export function deCaptura(e) {
  if (!e || typeof e !== 'object' || e.error || typeof e.oberta !== 'boolean' || !esRecompte(e.km_oberts) || !esRecompte(e.pistes_obertes)) return null;
  return { oberta: e.oberta, km: e.km_oberts, pistes: e.pistes_obertes, ...(typeof e.cremallera === 'boolean' ? { cremallera: e.cremallera } : {}) };
}

/** De la resposta de la font al mateix registre. El mateix criteri que «normalitza» d'eines/captura.mjs (hi ha una prova
    que els compara); a més, aquí un parte que no és d'avui no es dona per bo. */
export function deFont(resposta, nom, avui) {
  if (!resposta || typeof resposta !== 'object' || resposta.success !== true || !resposta.data || typeof resposta.data !== 'object') return null;
  const d = resposta.data;
  if (pla(d.station_name) !== pla(nom) || typeof d.is_open !== 'boolean') return null;
  const km = d.kilometers || {};
  const pistes = (d.skislopes || {}).stats || {};
  if (![km.open, km.total, pistes.open, pistes.total].every(esRecompte)) return null;
  if (km.open > km.total || pistes.open > pistes.total || !Number.isInteger(pistes.open) || !Number.isInteger(pistes.total)) return null;
  const m = /^(\d{2})\/(\d{2})\/(\d{4}) /.exec(String(d.updated || ''));
  if (!m || `${m[3]}-${m[2]}-${m[1]}` !== avui) return null; // encara és el parte d'un altre dia
  const crem = d.valldenuria_cremallera; // 1 funciona, 0 no; -1 a les estacions que no en tenen
  return { oberta: d.is_open, km: km.open, pistes: pistes.open, ...(crem === 1 || crem === 0 ? { cremallera: crem === 1 } : {}) };
}

/** Els fitxers d'un arxiu tar (ja descomprimit): { nom, dades }. Només fitxers normals. */
export function* fitxersTar(b) {
  const td = new TextDecoder();
  const text = (i, n) => { let f = i; while (f < i + n && b[f] !== 0) f++; return td.decode(b.subarray(i, f)); };
  for (let i = 0; i + 512 <= b.length;) {
    const nom = text(i, 100);
    if (!nom) break; // blocs de zeros: s'ha acabat
    const mida = parseInt(text(i + 124, 12).trim() || '0', 8);
    if (!Number.isFinite(mida) || mida < 0) break;
    const tipus = b[i + 156];
    const prefix = text(i + 345, 155);
    if (tipus === 48 || tipus === 0) yield { nom: prefix ? `${prefix}/${nom}` : nom, dades: b.subarray(i + 512, i + 512 + mida) };
    i += 512 + Math.ceil(mida / 512) * 512;
  }
}

/** Totes les captures de la branca «captures», d'una sola petició: { <data>: <estacions de la captura> }. */
async function captures(env, baixa, des, fins) {
  const o = env.GITHUB_OWNER || 'linesports';
  const r = env.GITHUB_REPO || 'seguiment-fgc';
  const demana = (clau) => baixa(`${GITHUB}/repos/${o}/${r}/tarball/captures`, {
    headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': AGENT, ...(clau ? { Authorization: `Bearer ${clau}` } : {}) },
    ...espera(15000),
  });
  let resp = await demana(env.GITHUB_TOKEN);
  // una clau caducada fa fallar fins i tot un repositori públic: es torna a provar sense
  if (env.GITHUB_TOKEN && [401, 403, 404].includes(resp.status)) resp = await demana(null);
  if (!resp.ok || !resp.body) throw new Error(`GitHub ha respost ${resp.status}.`);
  const b = new Uint8Array(await new Response(resp.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  if (b.length > MIDA_MAXIMA) throw new Error('L’arxiu de captures és massa gros.');
  const td = new TextDecoder();
  const perDia = {};
  for (const f of fitxersTar(b)) {
    const m = /(?:^|\/)captures\/(\d{4}-\d{2}-\d{2})\.json$/.exec(f.nom);
    if (!m || m[1] < des || m[1] > fins) continue;
    try {
      const doc = JSON.parse(td.decode(f.dades));
      if (doc && doc.estacions && typeof doc.estacions === 'object') perDia[m[1]] = doc.estacions;
    } catch { /* un fitxer mal escrit: aquell dia no té dada */ }
  }
  return perDia;
}

/** El parte d'avui d'una estació, demanat a la font. Null si falla o si encara no és el d'avui. */
async function directe(k, avui, baixa) {
  try {
    const r = await baixa(`${FONT}/${ESTACIONS[k].id}/report?days_offset=0&format=json&language=ca`, { headers: { Accept: 'application/json', 'Accept-Language': 'ca', 'User-Agent': AGENT }, ...espera(6000) });
    return r.ok ? deFont(await r.json(), ESTACIONS[k].nom, avui) : null;
  } catch { return null; }
}

/** Tot l'estat: les captures dels darrers dies i, si cal, el parte d'avui llegit a la font. */
export async function estat(env, ara = new Date(), baixa = fetch) {
  const { avui, hora } = araMadrid(ara);
  const des = diaAbans(avui, DIES);
  const perDia = await captures(env, baixa, des, avui);
  const dies = {};
  const dubtoses = new Set(); // estacions amb captura d'avui feta abans que sortís el parte del dia
  for (const data of Object.keys(perDia).filter((d) => esData(d) && d >= des && d <= avui).sort()) {
    for (const k of Object.keys(ESTACIONS)) {
      const e = deCaptura(perDia[data][k]);
      if (!e) continue;
      (dies[data] = dies[data] || {})[k] = e;
      if (data === avui && perDia[data][k].avis) dubtoses.add(k);
    }
  }
  // El parte surt entre les 08:00 i les 08:35: abans, la font encara dona el d'ahir.
  // També es torna a demanar el d'una estació amb Cremallera si la captura d'avui encara no en diu res.
  const incomplet = (k) => { const e = (dies[avui] || {})[k]; return !e || dubtoses.has(k) || (ESTACIONS[k].cremallera && typeof e.cremallera !== 'boolean'); };
  const falten = hora >= 8 ? Object.keys(ESTACIONS).filter(incomplet) : [];
  const llegides = [];
  await Promise.all(falten.map(async (k) => {
    const e = await directe(k, avui, baixa);
    if (!e) return;
    const desada = (dies[avui] || {})[k];
    // una captura bona d'avui mana (és la que quedarà): de la font només se n'agafa el que li falta
    (dies[avui] = dies[avui] || {})[k] = desada && !dubtoses.has(k) ? { ...desada, ...(typeof e.cremallera === 'boolean' ? { cremallera: e.cremallera } : {}) } : e;
    llegides.push(k);
  }));
  return { avui, generat: ara.toISOString(), dies, directe: llegides.sort() };
}

const CAPS = { 'Content-Type': 'application/json; charset=utf-8', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' };

export async function onRequest({ request, env, waitUntil }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' } });
  // una sola adreça a la memòria cau, sense paràmetres: «?x=…» no fa tornar a demanar res a GitHub
  const clau = new Request(`${new URL(request.url).origin}/estacions`, { method: 'GET' });
  const cau = typeof caches !== 'undefined' && caches.default ? caches.default : null;
  if (cau) {
    const desada = await cau.match(clau);
    if (desada) return desada;
  }
  let cos;
  try {
    cos = await estat(env || {});
  } catch (e) {
    return new Response(JSON.stringify({ error: 'Ara no es poden llegir les captures de les estacions.' }), { status: 503, headers: { ...CAPS, 'Cache-Control': 'no-store' } });
  }
  const resp = new Response(JSON.stringify(cos), { status: 200, headers: { ...CAPS, 'Cache-Control': `public, max-age=${MEMORIA}` } });
  if (cau) waitUntil(cau.put(clau, resp.clone()));
  return resp;
}
