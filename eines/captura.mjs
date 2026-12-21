// Captura diària de l'estat de les sis estacions d'FGC (oberta, km i pistes obertes).
//   node eines/captura.mjs [--sortida <carpeta>] [--data AAAA-MM-DD] [--nomes-pendents]
// Escriu <carpeta>/<AAAA-MM-DD>.json (per defecte, captures/ a l'arrel del repositori):
//   { data, capturat, estacions: { <clau>: { oberta, km_oberts, km_total, pistes_obertes, pistes_total, font, … } } }
// Les claus d'estació són les de dades/comu.json.
//
// Font: l'API JSON pública que llegeix la pàgina «Infoneu» de pirineu365.cat (una petició per estació, sense clau).
// No té històric: només dona el parte d'avui. Per això
//   · --data només serveix per comprovar que el dia és el que toca: si no és avui (Europe/Madrid), no s'escriu res;
//   · un dia que no es captura es perd i s'ha d'entrar a mà a l'editor.
// Mai no s'inventa cap valor: si una estació falla o la resposta no té la forma esperada, els seus camps queden
// a null amb «error», i la resta d'estacions es desen igualment.
// Tornar-lo a executar el mateix dia sobreescriu el fitxer del dia. Amb --nomes-pendents (el segon intent del dia)
// només es tornen a demanar les estacions que havien fallat o que encara no tenien el parte d'avui; si no n'hi ha
// cap, no es fa cap petició ni es toca el fitxer.
// Sense dependències: Node 18 o més nou.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const API = 'https://api.pirineu365.cat/api/v1/web/stations';
/** Clau de comu.json → identificador de l'estació a l'API i nom que n'esperem (per detectar un canvi d'identificadors). */
export const ESTACIONS = {
  'boi-taull': { id: 20, nom: 'Boí Taüll' },
  espot: { id: 18, nom: 'Espot' },
  'port-aine': { id: 19, nom: 'Port Ainé' },
  'la-molina': { id: 15, nom: 'La Molina' },
  'vall-de-nuria': { id: 16, nom: 'Vall de Núria' },
  vallter: { id: 17, nom: 'Vallter' },
};
const AGENT = 'seguiment-fgc-captura/1.0 (captura diaria de l\'estat de les estacions; LINE Sports Entertainment, linesportsent.com)';
const ESPERA_MS = 20000;

export const adreca = (id) => `${API}/${id}/report?days_offset=0&format=json&language=ca`;

/** La data d'avui (AAAA-MM-DD) a Europe/Madrid, que és la del parte. */
export function avuiMadrid(ara = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(ara).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

const pla = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const esRecompte = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const BUIT = { oberta: null, km_oberts: null, km_total: null, pistes_obertes: null, pistes_total: null };

/**
 * Funció pura: de la resposta de l'API al registre d'una estació. Valida l'esquema; si alguna cosa no quadra,
 * torna els camps a null amb «error» (mai un valor a mitges).
 * @param {object} resposta  el JSON de l'API
 * @param {{ nom: string, font: string, data: string }} que  nom esperat, adreça de la font i dia de la captura
 */
export function normalitza(resposta, { nom, font, data }) {
  const falla = (error) => ({ ...BUIT, font, error });
  if (!resposta || typeof resposta !== 'object' || resposta.success !== true || !resposta.data || typeof resposta.data !== 'object') return falla('La resposta no té la forma esperada (success/data).');
  const d = resposta.data;
  if (pla(d.station_name) !== pla(nom)) return falla(`La font respon per «${d.station_name}» i s'esperava «${nom}».`);
  if (typeof d.is_open !== 'boolean') return falla('Falta is_open (cert o fals).');
  const km = d.kilometers || {};
  const pistes = (d.skislopes || {}).stats || {};
  if (![km.open, km.total, pistes.open, pistes.total].every(esRecompte)) return falla('Falten els km o les pistes (kilometers / skislopes.stats).');
  if (km.open > km.total || pistes.open > pistes.total) return falla('La font dona més km o pistes oberts que el total.');
  if (!Number.isInteger(pistes.open) || !Number.isInteger(pistes.total)) return falla('El nombre de pistes no és enter.');
  const r = { oberta: d.is_open, km_oberts: km.open, km_total: km.total, pistes_obertes: pistes.open, pistes_total: pistes.total, font };
  if (typeof d.open_status === 'string') r.estat = d.open_status;
  // Vall de Núria: si el Cremallera funciona (1) o no (0). A les altres estacions la font hi posa -1 i no es desa.
  if (d.valldenuria_cremallera === 1 || d.valldenuria_cremallera === 0) r.cremallera = d.valldenuria_cremallera === 1;
  // «updated» ve com a dd/mm/aaaa hh:mm (hora d'Europe/Madrid): si no és d'avui, el parte encara és el d'un altre dia
  const m = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/.exec(String(d.updated || ''));
  if (m) {
    r.actualitzat = `${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}`;
    if (r.actualitzat.slice(0, 10) !== data) r.avis = `El parte de la font és del ${m[1]}/${m[2]}/${m[3]}, no d'avui.`;
  } else r.avis = 'La font no diu quan s\'ha actualitzat el parte.';
  return r;
}

/** Una sola petició a la font d'una estació. Sempre torna un registre (amb «error» si falla). */
async function captura(clau, data) {
  const { id, nom } = ESTACIONS[clau];
  const font = adreca(id);
  try {
    const r = await fetch(font, { headers: { Accept: 'application/json', 'Accept-Language': 'ca', 'User-Agent': AGENT }, signal: AbortSignal.timeout(ESPERA_MS) });
    if (!r.ok) return { ...BUIT, font, error: `La font ha respost ${r.status}.` };
    let cos;
    try { cos = await r.json(); } catch { return { ...BUIT, font, error: 'La font no ha respost amb JSON.' }; }
    return normalitza(cos, { nom, font, data });
  } catch (e) {
    return { ...BUIT, font, error: e && e.name === 'TimeoutError' ? `La font no ha respost en ${ESPERA_MS / 1000} s.` : `No s'ha pogut llegir la font (${(e && (e.cause?.code || e.message)) || 'error de xarxa'}).` };
  }
}

/** Una estació és pendent si no s'ha pogut llegir o si el parte encara no era el d'avui. */
export const pendent = (e) => !e || !!e.error || !!e.avis;

async function principal(args) {
  const valor = (nom) => { const i = args.indexOf(nom); return i >= 0 ? args[i + 1] : undefined; };
  const sortida = path.resolve(valor('--sortida') || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'captures'));
  const nomesPendents = args.includes('--nomes-pendents');
  const avui = avuiMadrid();
  const data = valor('--data') || avui;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) { console.error('La data ha de ser AAAA-MM-DD.'); return 2; }
  if (data !== avui) { console.error(`La font només dona el parte d'avui (${avui}): no es pot capturar el ${data}. No s'ha escrit res.`); return 2; }

  const fitxer = path.join(sortida, `${data}.json`);
  let abans = null;
  if (nomesPendents && fs.existsSync(fitxer)) {
    try { abans = JSON.parse(fs.readFileSync(fitxer, 'utf8')); } catch { abans = null; }
  }
  const claus = Object.keys(ESTACIONS);
  const cal = claus.filter((k) => !abans || pendent((abans.estacions || {})[k]));
  if (!cal.length) { console.log(`${data}: totes les estacions ja tenen el parte d'avui. Cap petició.`); resultat(0, false); return 0; }

  const estacions = {};
  for (const k of claus) {
    if (cal.includes(k)) estacions[k] = await captura(k, data); // d'una en una: sis peticions seguides, sense pressa
    else estacions[k] = abans.estacions[k];
  }
  // en el segon intent no es perd una dada bona d'abans per una fallada d'ara
  if (abans) for (const k of cal) if (estacions[k].error && abans.estacions?.[k] && !abans.estacions[k].error) estacions[k] = abans.estacions[k];

  const doc = { data, capturat: new Date().toISOString(), estacions };
  fs.mkdirSync(sortida, { recursive: true });
  fs.writeFileSync(fitxer, `${JSON.stringify(doc, null, 1)}\n`);

  const errors = claus.filter((k) => estacions[k].error);
  for (const k of claus) {
    const e = estacions[k];
    console.log(e.error ? `${k}: ERROR · ${e.error}` : `${k}: ${e.oberta ? 'oberta' : 'tancada'} · ${e.km_oberts}/${e.km_total} km · ${e.pistes_obertes}/${e.pistes_total} pistes${e.avis ? ` · AVÍS: ${e.avis}` : ''}`);
  }
  console.log(`Desat a ${fitxer}${errors.length ? ` amb ${errors.length} estació/ons sense dades` : ''}.`);
  resultat(errors.length, true);
  return 0;
}

/** Per al flux de GitHub Actions: quantes estacions han fallat i si s'ha escrit el fitxer. */
function resultat(errors, escrit) {
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `errors=${errors}\nescrit=${escrit}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) process.exitCode = await principal(process.argv.slice(2));
