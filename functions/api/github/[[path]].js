/* Porta de l'editor cap a GitHub (Cloudflare Pages Function): /api/github/<camí de l'API de GitHub>.
   L'editor ja no porta cap clau: la clau de GitHub és un secret de Cloudflare i només surt d'aquí cap a api.github.com.

   Què fa a cada petició:
   1. Valida la sessió de Cloudflare Access (capçalera Cf-Access-Jwt-Assertion): signatura RS256 amb les claus de l'equip,
      iss, aud, exp i nbf. Sense sessió vàlida: 401. Amb sessió però amb un correu que no és del domini permès: 403.
   2. Només deixa passar el que l'editor fa servir de debò (llista blanca de més avall), dins de repos/<propietari>/<repo>/,
      a les branques i carpetes de marca permeses. La resta: 403.
      Abans de moure una branca, compara l'arbre del commit nou amb el del cap de la branca: el commit ha de sortir
      d'aquell cap i només pot afegir o canviar fitxers permesos. Així no s'hi pot posar un arbre fet a part (un
      subarbre, l'arbre d'un commit antic o el d'una altra branca), que faria desaparèixer la resta del repositori.
      LECTURA: git/commits, git/trees i git/blobs es llegeixen per identificador (sha), i un sha pot ser de qualsevol
      objecte del repositori, no només de les carpetes de marca. Qui ha entrat (un compte del domini) pot arribar a
      llegir tot el repositori per aquí. No hi ha d'haver mai cap secret, al repositori.
   3. Hi afegeix la clau, reenvia la petició i torna el codi i el cos de GitHub (mai la clau ni les capçaleres de GitHub).
   4. Als commits hi afegeix «Editat per: <correu>», perquè quedi rastre de qui ho ha fet.
   A més, GET /api/github/sessio torna { correu } (no va a GitHub): l'editor ho fa servir per dir qui ha entrat.

   Variables (Workers & Pages > projecte > Settings > Variables and Secrets; per a Production i per a Preview):
     ACCESS_TEAM_DOMAIN    <equip>.cloudflareaccess.com
     ACCESS_AUD            l'«Application Audience (AUD) Tag» de l'aplicació d'Access que protegeix l'editor i /api/*
     GITHUB_OWNER          linesports
     GITHUB_REPO           seguiment-fgc
     GITHUB_TOKEN          SECRET («Encrypt»): clau «fine-grained» només d'aquest repositori, amb «Contents: Read and write»
     ALLOWED_EMAIL_DOMAIN  opcional; per defecte linesportsent.com
     GITHUB_BRANCHES       opcional; per defecte «main,esborranys»
     GITHUB_FOLDERS        opcional; per defecte «nescafe,isdin,ebro» (les carpetes de marca on es pot escriure)

   Proves en local (wrangler pages dev o eines/prova-proxy.mjs). NO s'han de definir mai a Cloudflare; encara que hi fossin,
   no fan res si l'adreça de la petició no és localhost, 127.0.0.1 o [::1]:
     PROVES_LOCALS=1        deixa que ACCESS_TEAM_DOMAIN sigui una adreça local (un emissor de prova amb les seves claus)
                            i fa cas de les dues variables següents. La sessió es continua validant igual.
     PROVES_LOCALS_GITHUB   adreça d'un GitHub de mentida (en lloc de https://api.github.com)
     PROVES_LOCALS_CORREU   correu que es dona per bo quan la petició no porta sessió d'Access (per obrir l'editor
                            en local sense Access al davant). És l'únic cas en què no es valida cap sessió. */

const GITHUB = 'https://api.github.com';
const MIDA = { blob: 12 * 1024 * 1024, arbre: 4 * 1024 * 1024, altres: 64 * 1024 }; // cos màxim de cada mena de petició
const SHA = /^[0-9a-f]{40}([0-9a-f]{24})?$/;
const NOM = /^[A-Za-z0-9._-]+$/;
const MEDIA = /\.(webp|jpe?g|png|avif|gif|mp4|webm)$/i;

class Rebuig extends Error {
  constructor(estat, text) { super(text); this.estat = estat; }
}
const resposta = (estat, cos, tipus) => new Response(typeof cos === 'string' || cos == null || cos instanceof ReadableStream ? cos : JSON.stringify(cos), {
  status: estat,
  headers: { ...(cos == null ? {} : { 'Content-Type': tipus || 'application/json; charset=utf-8' }), 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' },
});
const llista = (text, defecte) => String(text || defecte).split(',').map((x) => x.trim()).filter(Boolean);
const esLocal = (url) => ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);

/* ---------- sessió de Cloudflare Access ---------- */
const deB64url = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const deJson = (t) => JSON.parse(new TextDecoder().decode(deB64url(t)));
const claus = { emissor: '', quan: 0, perKid: new Map() }; // claus públiques de l'equip: roten, es trien pel «kid»

async function clauDe(emissor, kid) {
  const ara = Date.now();
  const cal = claus.emissor !== emissor || ara - claus.quan > 3600e3 || (!claus.perKid.has(kid) && ara - claus.quan > 60e3);
  if (cal) {
    const r = await fetch(`${emissor}/cdn-cgi/access/certs`, { redirect: 'manual' });
    if (!r.ok) throw new Rebuig(503, 'No s’han pogut llegir les claus de Cloudflare Access.');
    const { keys } = await r.json();
    claus.emissor = emissor; claus.quan = ara; claus.perKid = new Map((keys || []).filter((k) => k.kty === 'RSA' && k.kid).map((k) => [k.kid, k]));
  }
  return claus.perKid.get(kid) || null;
}

/** Torna el correu de qui ha entrat, o llança 401/403. */
async function sessio(request, env, url, proves) {
  const emissor = String(env.ACCESS_TEAM_DOMAIN || '').trim().replace(/\/+$/, '');
  const aud = String(env.ACCESS_AUD || '').trim();
  const domini = String(env.ALLOWED_EMAIL_DOMAIN || 'linesportsent.com').trim().replace(/^@/, '').toLowerCase();
  const delDomini = (correu) => {
    const c = String(correu || '').trim().toLowerCase();
    const parts = c.split('@');
    if (parts.length !== 2 || !parts[0] || /\s/.test(c) || parts[1] !== domini) throw new Rebuig(403, `Només hi poden entrar els comptes @${domini}.`);
    return c;
  };
  const jwt = request.headers.get('Cf-Access-Jwt-Assertion') || '';
  if (!jwt && proves && env.PROVES_LOCALS_CORREU) return delDomini(env.PROVES_LOCALS_CORREU);
  if (!jwt) throw new Rebuig(401, 'Cal entrar amb el compte de LINE (no hi ha sessió de Cloudflare Access).');

  let iss;
  if (/^[a-z0-9-]+\.cloudflareaccess\.com$/i.test(emissor.replace(/^https:\/\//i, ''))) iss = `https://${emissor.replace(/^https:\/\//i, '').toLowerCase()}`;
  else if (proves && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(emissor)) iss = emissor;
  if (!iss || !aud) throw new Rebuig(503, 'Falta configurar ACCESS_TEAM_DOMAIN i ACCESS_AUD.');

  const no = () => new Rebuig(401, 'La sessió no és vàlida o ha caducat: torna a entrar.');
  const parts = jwt.split('.');
  if (parts.length !== 3 || jwt.length > 8192) throw no();
  let cap; let dades; let signatura;
  try { cap = deJson(parts[0]); dades = deJson(parts[1]); signatura = deB64url(parts[2]); } catch { throw no(); }
  if (!cap || cap.alg !== 'RS256' || typeof cap.kid !== 'string' || !dades || typeof dades !== 'object') throw no();
  const jwk = await clauDe(iss, cap.kid);
  if (!jwk) throw no();
  const clau = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const bona = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', clau, signatura, new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!bona) throw no();
  const ara = Math.floor(Date.now() / 1000);
  const auds = Array.isArray(dades.aud) ? dades.aud : [dades.aud];
  if (dades.iss !== iss || !auds.includes(aud)) throw no();
  if (typeof dades.exp !== 'number' || dades.exp <= ara) throw no();
  if (typeof dades.nbf === 'number' && dades.nbf > ara + 60) throw no();
  if (!dades.email) throw new Rebuig(403, 'La sessió no porta cap correu.'); // p. ex. un «service token»: aquí no hi entra
  return delDomini(dades.email);
}

/* ---------- què es deixa passar ---------- */
/** Trossos del camí, descodificats una sola vegada. Res de «..», barres amagades ni codificacions dobles. */
function trossos(cami) {
  if (!cami || cami.length > 1024) throw new Rebuig(403, 'Camí no permès.');
  return cami.split('/').map((t) => {
    let d;
    try { d = decodeURIComponent(t); } catch { throw new Rebuig(403, 'Camí no permès.'); }
    // eslint-disable-next-line no-control-regex
    if (!d || d === '.' || d === '..' || /[\\/%\u0000-\u001f\u007f]/.test(d)) throw new Rebuig(403, 'Camí no permès.');
    return d;
  });
}
/** Un fitxer que l'editor pot escriure: dades de la marca, js/dades.js i fotografies; res més del repositori. */
function fitxerPermes(p, carpetes) {
  if (typeof p !== 'string' || p.length > 300 || /[\\\u0000-\u001f]/.test(p)) return false; // eslint-disable-line no-control-regex
  const t = p.split('/');
  if (t.some((x) => !x || x === '.' || x === '..') || !carpetes.includes(t[0])) return false;
  const resta = t.slice(1).join('/');
  return resta === 'js/dades.js' || resta === 'dades/comu.json' || /^dades\/marques\/.+\.json$/.test(resta) || (/^recursos\/media\/.+/.test(resta) && MEDIA.test(resta));
}
const sha = (x) => { if (typeof x !== 'string' || !SHA.test(x)) throw new Rebuig(403, 'Petició no permesa.'); return x; };

/** Abans de moure una branca cap a un commit: el commit ha de tenir com a únic pare el cap actual de la branca, i el seu
    arbre només pot diferir del del cap en fitxers permesos, afegits o canviats (mai trets). Els arbres i els commits es
    poden crear amb qualsevol sha del repositori; aquí és on es mira d'on surten de debò. */
async function provinenca(llegeix, base, brancaCodificada, nou, carpetes) {
  const passat = () => new Rebuig(422, 'El canvi no surt del cap de la branca: torna a carregar i prova-ho de nou.'); // l'editor ho torna a fer sobre el cap nou
  const [ref, c] = await Promise.all([llegeix(`${base}/git/ref/heads/${brancaCodificada}`), llegeix(`${base}/git/commits/${nou}`)]);
  if (!ref || !ref.object || !c || !c.tree) throw passat();
  const cap = ref.object.sha;
  if (!Array.isArray(c.parents) || c.parents.length !== 1 || c.parents[0].sha !== cap) throw passat();
  const pare = await llegeix(`${base}/git/commits/${sha(cap)}`);
  if (!pare || !pare.tree) throw passat();
  if (pare.tree.sha === c.tree.sha) return;
  const [abans, ara] = await Promise.all([pare.tree.sha, c.tree.sha].map((s) => llegeix(`${base}/git/trees/${sha(s)}?recursive=1`)));
  if (!abans || !ara || !Array.isArray(abans.tree) || !Array.isArray(ara.tree)) throw passat();
  if (abans.truncated || ara.truncated) throw new Rebuig(503, 'El repositori és massa gros per comprovar el canvi: avisa qui porta la web.');
  const fitxers = (a) => new Map(a.tree.filter((f) => f.type !== 'tree').map((f) => [f.path, f]));
  const vell = fitxers(abans); const nouA = fitxers(ara);
  const no = (p) => new Rebuig(403, `El canvi toca fitxers no permesos: ${String(p).slice(0, 120)}`);
  for (const p of vell.keys()) if (!nouA.has(p)) throw no(p); // l'editor no treu mai cap fitxer
  for (const [p, f] of nouA) {
    const v = vell.get(p);
    if (v && v.sha === f.sha && v.mode === f.mode && v.type === f.type) continue;
    if (f.type !== 'blob' || f.mode !== '100644' || !fitxerPermes(p, carpetes)) throw no(p);
  }
}

/** Mira la petició contra la llista blanca i torna { cami, cos } per a GitHub (el cos, refet només amb els camps coneguts). */
async function prepara(request, url, t, cfg, correu, llegeix) {
  const m = request.method;
  const q = [...url.searchParams.keys()];
  const fora = () => new Rebuig(403, 'Petició no permesa.');
  const branca = (b) => { if (!cfg.branques.includes(b)) throw new Rebuig(403, `Branca no permesa: ${b}`); return encodeURIComponent(b); };
  const cos = async (max) => {
    if (!/^application\/json\b/i.test(request.headers.get('Content-Type') || '')) throw new Rebuig(415, 'El cos ha de ser JSON.');
    if (Number(request.headers.get('Content-Length') || 0) > max) throw new Rebuig(413, 'La petició és massa gran.');
    const b = await request.arrayBuffer();
    if (b.byteLength > max) throw new Rebuig(413, 'La petició és massa gran.');
    return b;
  };
  const objecte = async (max) => {
    let x;
    try { x = JSON.parse(new TextDecoder().decode(await cos(max))); } catch (e) { if (e instanceof Rebuig) throw e; throw new Rebuig(400, 'El cos no és JSON.'); }
    if (!x || typeof x !== 'object' || Array.isArray(x)) throw new Rebuig(400, 'El cos no és JSON.');
    return x;
  };
  const base = `repos/${cfg.propietari}/${cfg.repo}`;
  const [a, b, ...r] = t;

  if (a === 'contents' && m === 'GET' && b) { // llegir un fitxer d'una branca
    if (q.length !== 1 || q[0] !== 'ref' || !cfg.carpetes.includes(b)) throw fora();
    return { cami: `${base}/contents/${[b, ...r].map(encodeURIComponent).join('/')}?ref=${branca(url.searchParams.get('ref'))}` };
  }
  if (a !== 'git' || q.some((k) => !(b === 'trees' && m === 'GET' && k === 'recursive'))) throw fora();
  if (b === 'ref' && m === 'GET' && r.length === 2 && r[0] === 'heads') return { cami: `${base}/git/ref/heads/${branca(r[1])}` };
  if (b === 'commits' && m === 'GET' && r.length === 1) return { cami: `${base}/git/commits/${sha(r[0])}` };
  if (b === 'blobs' && m === 'GET' && r.length === 1) return { cami: `${base}/git/blobs/${sha(r[0])}` };
  if (b === 'trees' && m === 'GET' && r.length === 1) {
    if (q.length && url.searchParams.get('recursive') !== '1') throw fora();
    return { cami: `${base}/git/trees/${sha(r[0])}${q.length ? '?recursive=1' : ''}` };
  }
  if (b === 'blobs' && m === 'POST' && !r.length) return { cami: `${base}/git/blobs`, cos: await cos(MIDA.blob) }; // fotografia en base64: no es desfà, es reenvia
  if (b === 'trees' && m === 'POST' && !r.length) {
    const x = await objecte(MIDA.arbre);
    if (!Array.isArray(x.tree) || !x.tree.length || x.tree.length > 500) throw fora();
    const tree = x.tree.map((f) => {
      if (!f || f.mode !== '100644' || f.type !== 'blob') throw fora();
      if (!fitxerPermes(f.path, cfg.carpetes)) throw new Rebuig(403, `Fitxer no permès: ${String(f.path).slice(0, 120)}`);
      if (typeof f.sha === 'string') return { path: f.path, mode: '100644', type: 'blob', sha: sha(f.sha) };
      if (typeof f.content !== 'string' || MEDIA.test(f.path)) throw fora();
      return { path: f.path, mode: '100644', type: 'blob', content: f.content };
    });
    return { cami: `${base}/git/trees`, cos: JSON.stringify({ base_tree: sha(x.base_tree), tree }) };
  }
  if (b === 'commits' && m === 'POST' && !r.length) {
    const x = await objecte(MIDA.altres);
    if (typeof x.message !== 'string' || !x.message.trim() || !Array.isArray(x.parents) || x.parents.length !== 1) throw fora();
    const missatge = `${x.message.replace(/\n+Editat per: .*$/s, '').slice(0, 2000)}\n\nEditat per: ${correu}`;
    return { cami: `${base}/git/commits`, cos: JSON.stringify({ message: missatge, tree: sha(x.tree), parents: [sha(x.parents[0])] }) };
  }
  if (b === 'refs' && m === 'POST' && !r.length) { // crear la branca d'esborranys (mai la de la web, que és la primera)
    const x = await objecte(MIDA.altres);
    const nom = typeof x.ref === 'string' && x.ref.startsWith('refs/heads/') ? x.ref.slice(11) : '';
    if (!cfg.branques.slice(1).includes(nom)) throw new Rebuig(403, 'Branca no permesa.');
    const web = await llegeix(`${base}/git/ref/heads/${encodeURIComponent(cfg.branques[0])}`); // només des del cap de la web
    if (!web || !web.object || web.object.sha !== sha(x.sha)) throw new Rebuig(403, 'La branca només es pot crear des del cap de la web.');
    return { cami: `${base}/git/refs`, cos: JSON.stringify({ ref: `refs/heads/${nom}`, sha: x.sha }) };
  }
  if (b === 'refs' && m === 'PATCH' && r.length === 2 && r[0] === 'heads') { // avançar una branca; mai forçant
    const x = await objecte(MIDA.altres);
    const b2 = branca(r[1]);
    await provinenca(llegeix, base, b2, sha(x.sha), cfg.carpetes);
    return { cami: `${base}/git/refs/heads/${b2}`, cos: JSON.stringify({ sha: x.sha, force: false }) };
  }
  throw fora();
}

export async function onRequest({ request, env }) {
  try {
    const url = new URL(request.url);
    const proves = env.PROVES_LOCALS === '1' && esLocal(url);
    if (!['GET', 'POST', 'PATCH'].includes(request.method)) throw new Rebuig(405, 'Mètode no permès.');
    // Les escriptures només poden venir de la mateixa web (una altra pàgina no pot fer servir la sessió de qui hi ha entrat).
    if (request.method !== 'GET') {
      const origen = request.headers.get('Origin');
      const lloc = request.headers.get('Sec-Fetch-Site');
      if (origen !== url.origin || (lloc && lloc !== 'same-origin')) throw new Rebuig(403, 'Petició d’un altre origen.');
    }
    const correu = await sessio(request, env, url, proves);

    const prefix = '/api/github/';
    if (!url.pathname.startsWith(prefix)) throw new Rebuig(403, 'Camí no permès.');
    const t = trossos(url.pathname.slice(prefix.length));
    if (t.length === 1 && t[0] === 'sessio' && request.method === 'GET' && !url.search) return resposta(200, { correu });

    const cfg = { propietari: String(env.GITHUB_OWNER || ''), repo: String(env.GITHUB_REPO || ''), branques: llista(env.GITHUB_BRANCHES, 'main,esborranys'), carpetes: llista(env.GITHUB_FOLDERS, 'nescafe,isdin,ebro') };
    if (!NOM.test(cfg.propietari) || !NOM.test(cfg.repo) || !env.GITHUB_TOKEN) throw new Rebuig(503, 'Falta configurar GITHUB_OWNER, GITHUB_REPO i GITHUB_TOKEN.');
    if (t.length < 5 || t[0] !== 'repos' || t[1] !== cfg.propietari || t[2] !== cfg.repo) throw new Rebuig(403, 'Només es pot treballar amb el repositori de la web.');
    const api = proves && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(env.PROVES_LOCALS_GITHUB || '') ? env.PROVES_LOCALS_GITHUB : GITHUB;
    // Lectures que fa la mateixa porta per comprovar d'on surt un canvi (mai tornen res a qui ha fet la petició).
    const llegeix = async (cami) => {
      let r;
      try { r = await fetch(`${api}/${cami}`, { headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'seguiment-fgc-editor' } }); } catch { throw new Rebuig(502, 'No hi ha connexió amb GitHub.'); }
      if (r.status === 404) return null;
      if (!r.ok) throw new Rebuig(502, `GitHub no ha deixat comprovar el canvi (${r.status}).`);
      return r.json();
    };
    const { cami, cos } = await prepara(request, url, t.slice(3), cfg, correu, llegeix);

    const demanat = request.headers.get('Accept') || '';
    let r;
    try {
      r = await fetch(`${api}/${cami}`, {
        method: request.method,
        headers: {
          Authorization: `Bearer ${env.GITHUB_TOKEN}`,
          Accept: /^application\/vnd\.github[a-z0-9.+-]*$/i.test(demanat) ? demanat : 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'seguiment-fgc-editor',
          ...(cos ? { 'Content-Type': 'application/json' } : {}),
        },
        body: cos || undefined,
      });
    } catch { throw new Rebuig(502, 'No hi ha connexió amb GitHub.'); }
    // De GitHub només en surt el codi, el cos i el tipus de contingut.
    return resposta(r.status, r.status === 204 || r.status === 304 ? null : r.body, r.headers.get('Content-Type') || 'application/octet-stream');
  } catch (e) {
    if (e instanceof Rebuig) return resposta(e.estat, { message: e.message });
    console.error('porta cap a GitHub:', e && e.name, e && e.message); // als registres de Cloudflare; mai a la resposta
    return resposta(500, { message: 'Error intern de la porta cap a GitHub.' });
  }
}
