/* Edició de debò des de GitHub Pages. Si dades/config.json porta un bloc «github» i qui edita hi ha entrat
   amb una clau de GitHub, l'editor llegeix i escriu el repositori de la web amb l'API de GitHub:
   - l'esborrany es desa a la branca «esborranys» (no publica res ni torna a construir la web);
   - les fotografies pujades també van a «esborranys» fins que es publiquen;
   - publicar fa un sol commit a la branca de la web amb js/dades.js, la versió i les fotografies que calen.
   Només toca la carpeta de la marca; el període i les dades d'estació (comu.json) són de totes les marques
   i, a l'esborrany, s'escriuen a la carpeta de cadascuna.
   Sense clau, l'editor continua en mode de demostració (editor/js/demo.js).

   Mode «servidor» (Cloudflare): si el bloc «github» porta «api» amb un camí del mateix lloc (p. ex. "/api/github"),
   l'editor no demana ni desa cap clau. Qui hi entra ja ha passat per Cloudflare Access amb el compte de LINE, i les
   peticions van a una funció del mateix lloc que hi posa la clau (functions/api/github/[[path]].js al repositori de la web).
   Un 401 vol dir que la sessió ha caducat: recarregar la pàgina torna a passar per l'entrada. Les fotografies pendents
   també es llegeixen per aquesta porta (el repositori és privat). Si la funció no hi és (el mateix repositori servit
   des de GitHub Pages), es torna al mode de la clau. */
(function () {
  const N = window.NUCLI;
  const anterior = ED.api;
  let mode = null; // null: encara no se sap · 'github' · 'altre'
  let cfg = null; // dades/config.json
  let G = null; // { api, o, r, c, web, esb, marques }
  const clauToken = () => `quinzenal-github:${G.o}/${G.r}`;
  const error = (text, estat, dades) => Object.assign(new Error(text), { estat, dades: { error: text, ...dades } });
  const copia = (x) => JSON.parse(JSON.stringify(x));
  const json = (x) => `${JSON.stringify(x, null, 1)}\n`;
  const ruta = (p) => p.split('/').map(encodeURIComponent).join('/');

  async function llegeixConfig() {
    if (cfg) return cfg;
    try { const r = await fetch('../dades/config.json', { cache: 'no-store' }); cfg = r.ok ? await r.json() : {}; } catch { cfg = {}; }
    const g = cfg.github;
    if (g && g.propietari && g.repo) {
      let api = (g.api || 'https://api.github.com').replace(/\/$/, '');
      let servidor = false; // «api» relatiu o del mateix origen: la clau la posa el servidor
      try { const u = new URL(api, location.href); servidor = !!g.api && u.origin === location.origin; if (servidor) api = u.href.replace(/\/$/, ''); } catch { /* adreça estranya: com fins ara */ }
      G = { api, servidor, o: g.propietari, r: g.repo, c: g.carpeta || cfg.marcaPrincipal,
        web: g.branca || 'main', esb: g.esborranys || 'esborranys', marques: g.marques || [cfg.marcaPrincipal], adreca: g.adreca || '' };
    }
    return cfg;
  }
  const CADUCADA = 'La sessió ha caducat: recarrega la pàgina per tornar a entrar. L’últim canvi no s’ha desat.';
  const token = () => { try { return localStorage.getItem(clauToken()) || ''; } catch { return ''; } };

  /* ---------- API de GitHub ---------- */
  async function gh(metode, cami, cos, accept) {
    let r;
    try {
      r = await fetch(`${G.api}/${cami}`, {
        method: metode, cache: 'no-store',
        ...(G.servidor ? { redirect: 'manual' } : {}), // amb la sessió caducada, Access respon amb una redirecció cap a l'entrada
        headers: { ...(G.servidor ? {} : { Authorization: `Bearer ${token()}` }), Accept: accept || 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(cos ? { 'Content-Type': 'application/json' } : {}) },
        body: cos ? JSON.stringify(cos) : undefined,
      });
    } catch { throw error('No hi ha connexió amb GitHub.', 0); }
    if (G.servidor && (r.type === 'opaqueredirect' || (r.status >= 300 && r.status < 400))) throw error(CADUCADA, 401);
    if (r.status === 404) return null;
    if (!r.ok) {
      let x = {};
      try { x = await r.json(); } catch { /* sense cos */ }
      if (r.status === 401) throw error(G.servidor ? CADUCADA : 'La clau de GitHub no val o ha caducat: torna a entrar.', 401);
      if (r.status === 403) throw error(G.servidor ? `No es pot fer${x.message ? `: ${x.message}` : '.'}` : `GitHub no deixa fer-ho amb aquesta clau${x.message ? ` (${x.message})` : ''}.`, 403);
      throw error(`GitHub ha respost amb un error (${r.status}${x.message ? `: ${x.message}` : ''}).`, r.status, { github: x.message });
    }
    if (accept && accept.includes('raw')) return r;
    return r.status === 204 ? {} : r.json();
  }
  const repo = (cami) => `repos/${G.o}/${G.r}${cami ? `/${cami}` : ''}`;
  async function text(branca, cami) {
    const r = await gh('GET', repo(`contents/${ruta(cami)}?ref=${encodeURIComponent(branca)}`), null, 'application/vnd.github.raw+json');
    return r ? r.text() : null;
  }
  async function jsonDe(branca, cami) { const t = await text(branca, cami); return t == null ? null : JSON.parse(t); }
  const cap = {}; // darrer commit conegut de cada branca: { commit, tree }
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
  /** Just després d'un altre commit (publicar una marca darrere l'altra), GitHub pot trigar uns segons a servir-lo:
      la branca ja l'assenyala però el commit o l'arbre encara responen 404. Es torna a demanar abans de donar-ho per perdut. */
  const TARD = 'GitHub encara no serveix l’últim canvi del repositori. Torna-ho a provar d’aquí a uns segons.';
  async function capDe(branca) {
    for (let intent = 0; intent < 4; intent++) {
      const ref = await gh('GET', repo(`git/ref/heads/${encodeURIComponent(branca)}`));
      if (!ref) return null;
      const c = await gh('GET', repo(`git/commits/${ref.object.sha}`));
      if (c) return (cap[branca] = { commit: c.sha, tree: c.tree.sha });
      await pausa(900);
    }
    throw error(TARD, 409);
  }
  async function existeix(branca) { return cap[branca] || capDe(branca); }
  /** Un sol commit amb tots els fitxers: [{ path, content }] (text) o [{ path, sha }] (blob ja pujat). */
  async function commit(branca, fitxers, missatge) {
    for (let intent = 0; intent < 4; intent++) {
      let base = intent === 0 ? cap[branca] : null;
      if (!base) base = await capDe(branca);
      if (!base && branca === G.esb) { // la branca d'esborranys es crea la primera vegada, des de la web
        const web = await capDe(G.web);
        await gh('POST', repo('git/refs'), { ref: `refs/heads/${G.esb}`, sha: web.commit });
        base = await capDe(G.esb);
      }
      if (!base) throw error(`No trobo la branca «${branca}» del repositori.`, 404);
      const arbre = await gh('POST', repo('git/trees'), { base_tree: base.tree, tree: fitxers.map((f) => ({ path: f.path, mode: '100644', type: 'blob', ...(f.sha ? { sha: f.sha } : { content: f.content }) })) });
      const c = await gh('POST', repo('git/commits'), { message: missatge, tree: arbre.sha, parents: [base.commit] });
      try {
        await gh('PATCH', repo(`git/refs/heads/${encodeURIComponent(branca)}`), { sha: c.sha, force: false });
        cap[branca] = { commit: c.sha, tree: arbre.sha };
        return c.sha;
      } catch (e) {
        if (e.estat !== 422 && e.estat !== 409) throw e; // algú altre hi ha escrit mentrestant: es torna a fer sobre el seu
        cap[branca] = null;
      }
    }
    throw error('No s’ha pogut desar: el repositori canviava mentrestant. Torna-ho a provar.', 409);
  }
  async function arbre(branca) {
    const base = await capDe(branca);
    if (!base) return new Map();
    let t = null;
    for (let intent = 0; intent < 4 && !t; intent++) {
      if (intent) await pausa(900);
      t = await gh('GET', repo(`git/trees/${base.tree}?recursive=1`));
    }
    if (!t) throw error(TARD, 409);
    return new Map(t.tree.filter((x) => x.type === 'blob').map((x) => [x.path, x.sha]));
  }
  const aBase64 = (blob) => new Promise((resol, falla) => { const r = new FileReader(); r.onload = () => resol(String(r.result).split(',')[1]); r.onerror = () => falla(r.error); r.readAsDataURL(blob); });

  /* ---------- estat ---------- */
  const dir = () => `${G.c}/dades/marques/${ED.marca}`;
  let base = null; // { comu, doc, publicat: { versio, activada } | null, versio: versió sencera | null, index: [{ id, quan, quinzena, resum }] }
  let desat = { comu: '', doc: '' };
  const media = (ED.media = new Map()); // src → adreça que pot ensenyar el navegador (fotografies que encara no són a la web)

  const versions = () => base.index.map((v) => ({ ...v, actual: !!base.publicat && v.id === base.publicat.versio })).sort((a, b) => b.id.localeCompare(a.id));
  const publicat = () => (base.versio && base.publicat ? { versio: base.versio.id, quan: base.versio.quan, activada: base.publicat.activada, font: base.versio.font } : null);

  async function carrega() {
    if (!ED.marca) ED.marca = cfg.marcaPrincipal;
    const ara = await existeix(G.esb);
    const de = async (cami) => (ara ? (await jsonDe(G.esb, cami)) || jsonDe(G.web, cami) : jsonDe(G.web, cami));
    const [comu, doc, pub, index] = await Promise.all([de(`${G.c}/dades/comu.json`), de(`${dir()}/esborrany.json`), jsonDe(G.web, `${dir()}/publicat.json`), jsonDe(G.web, `${dir()}/versions.json`)]);
    if (!comu || !doc) throw error('No trobo les dades d’aquesta marca al repositori.', 404);
    const versio = pub ? await jsonDe(G.web, `${dir()}/versions/${pub.versio}.json`) : null;
    base = { comu, doc, publicat: pub, versio, index: index || (versio ? [{ id: versio.id, quan: versio.quan, quinzena: versio.quinzena, resum: versio.resum }] : []) };
    desat = { comu: json(comu), doc: json(doc) };
    if (ara) pendents().catch(() => {}); // fotografies pujades i encara no publicades: per a la vista prèvia
  }
  /** Les fotografies que només són a l'esborrany es baixen per ensenyar-les (la web encara no les té). */
  async function pendents() {
    const [esb, web] = await Promise.all([arbre(G.esb), arbre(G.web)]);
    const prefix = `${G.c}/recursos/media/`;
    const falten = [...esb].filter(([p, sha]) => p.startsWith(prefix) && web.get(p) !== sha);
    await Promise.all(falten.map(async ([p, sha]) => {
      const r = await gh('GET', repo(`git/blobs/${sha}`), null, 'application/vnd.github.raw+json');
      if (r) media.set(p.slice(G.c.length + 1), URL.createObjectURL(await r.blob()));
    }));
    if (falten.length && ED.vista) { ED.vista.envia(); if (ED.pinta) ED.pinta(); }
  }

  async function desaEsborrany(comu, doc) {
    const fitxers = [];
    const tc = json(comu);
    const td = json(doc);
    if (tc !== desat.comu) for (const m of G.marques) fitxers.push({ path: `${m}/dades/comu.json`, content: tc });
    if (td !== desat.doc) fitxers.push({ path: `${dir()}/esborrany.json`, content: td });
    if (fitxers.length) await commit(G.esb, fitxers, `Esborrany · ${doc.marca.nom}`);
    desat = { comu: tc, doc: td };
    base.comu = copia(comu); base.doc = copia(doc);
  }

  const capcalera = (v) => `// Versió publicada el ${v.quan}. La genera l’editor en publicar: no l’editis a mà.\nwindow.DADES = `;
  // DADES_QUAN: quan s'ha publicat. La web hi posa «Actualitzat el»; ningú no ha d'escriure el dia a mà.
  const dadesJs = (v) => `${capcalera(v)}${json(v.dades).trimEnd()};\nwindow.DADES_QUAN = ${JSON.stringify(v.quan)};\n`;
  const avisWeb = 'La web del client s’actualitza en un parell de minuts.';

  async function publica() {
    const pub = publicat();
    const { comu, doc } = base;
    const bloqueja = N.revisa(comu, doc, pub && pub.font).filter((x) => x.nivell === 'bloqueja');
    if (bloqueja.length) throw error('Hi ha punts que impedeixen publicar.', 409, { bloqueja: bloqueja.map((x) => x.text) });
    const dades = N.publicable(comu, doc);
    const abans = pub ? N.publicable(pub.font.comu, pub.font.doc) : null;
    if (abans && N.igual(abans, dades)) throw error('No hi ha cap canvi respecte de la versió publicada.', 409);
    const ara = new Date();
    const id = ara.toISOString().slice(0, 19).replace(/:/g, '-');
    const v = { id, quan: ara.toISOString(), quinzena: doc.quinzena, resum: N.canvis(abans, dades), dades, font: { comu: copia(comu), doc: copia(doc) } };
    // les fotografies que la web encara no té es copien des de l'esborrany (el mateix blob: no es tornen a pujar)
    const [web, esb] = await Promise.all([arbre(G.web), arbre(G.esb)]);
    const fitxers = [];
    const falten = [];
    for (const f of N.fitxers(dades)) {
      const p = `${G.c}/${f}`;
      if (!f.startsWith('recursos/') || f.includes('..') || web.has(p)) continue;
      if (esb.has(p)) fitxers.push({ path: p, sha: esb.get(p) }); else falten.push(f);
    }
    const index = [{ id, quan: v.quan, quinzena: v.quinzena, resum: v.resum }, ...base.index];
    const pubNou = { versio: id, activada: ara.toISOString() };
    fitxers.push(
      { path: `${G.c}/js/dades.js`, content: dadesJs(v) },
      { path: `${dir()}/versions/${id}.json`, content: json(v) },
      { path: `${dir()}/versions.json`, content: json(index) },
      { path: `${dir()}/publicat.json`, content: json(pubNou) },
      // la demostració (qui obre l'editor sense clau) parteix de la darrera versió publicada
      { path: `${G.c}/dades/comu.json`, content: json(comu) },
      { path: `${dir()}/esborrany.json`, content: json(doc) },
    );
    const q = comu.quinzenes.find((x) => x.id === doc.quinzena);
    await commit(G.web, fitxers, `Publica ${doc.marca.nom}: quinzena ${q ? N.nomQuinzena(q) : doc.quinzena} (${id})`);
    Object.assign(base, { versio: v, publicat: pubNou, index });
    return { versio: id, falten, resum: v.resum, publicat: publicat(), versions: versions(), avis: `Publicat. ${avisWeb}` };
  }

  async function recupera(id, ambEsborrany) {
    const v = await jsonDe(G.web, `${dir()}/versions/${id}.json`);
    if (!v) throw error('No trobo aquesta versió.', 404);
    const pubNou = { versio: id, activada: new Date().toISOString() };
    await commit(G.web, [{ path: `${G.c}/js/dades.js`, content: dadesJs(v) }, { path: `${dir()}/publicat.json`, content: json(pubNou) },
      { path: `${G.c}/dades/comu.json`, content: json(v.font.comu) }, { path: `${dir()}/esborrany.json`, content: json(v.font.doc) }],
      `Torna ${v.font.doc.marca.nom} a la versió ${id}`);
    Object.assign(base, { versio: v, publicat: pubNou });
    let esborrany = null;
    if (ambEsborrany) { await desaEsborrany(v.font.comu, v.font.doc); esborrany = copia(v.font); }
    return { versio: id, falten: [], esborrany, publicat: publicat(), versions: versions(), avis: avisWeb };
  }

  async function pujaFitxer(blob, ext) {
    if (!['webp', 'jpg'].includes(ext)) throw error('Des de la web només es poden pujar fotografies.', 400);
    if (blob.size > 8e6) throw error('La fotografia és massa gran.', 400);
    const b = await gh('POST', repo('git/blobs'), { content: await aBase64(blob), encoding: 'base64' });
    const nom = `${[...crypto.getRandomValues(new Uint8Array(5))].map((x) => x.toString(16).padStart(2, '0')).join('')}.${ext}`;
    const src = `recursos/media/${ED.marca}/${nom}`;
    await commit(G.esb, [{ path: `${G.c}/${src}`, sha: b.sha }], `Fotografia · ${base.doc.marca.nom}`);
    media.set(src, URL.createObjectURL(blob));
    return { src, mida: blob.size };
  }

  async function fes(cami, cos, extra) {
    const q = new URLSearchParams(extra || '');
    if (cami === 'estat') {
      return { marca: ED.marca, marques: ED.marquesDelPM(ED.marca, base.doc.marca.nom, (id) => `../../${encodeURIComponent(id)}/editor/`), comu: copia(base.comu), doc: copia(base.doc), errors: N.valida(base.comu, base.doc),
        publicat: publicat(), versions: versions(), eines: { ffmpeg: false, sips: false },
        config: { principal: true, puja: false, web: G.adreca || `../`, sortida: G.adreca || '' } };
    }
    if (cami === 'esborrany') {
      const x = typeof cos === 'string' ? JSON.parse(cos) : cos;
      if (!x.doc || !x.doc.marca || x.doc.marca.id !== ED.marca) throw error('L’esborrany no és d’aquesta marca.', 400);
      const errors = N.valida(x.comu, x.doc);
      if (errors.length) throw error('No s’ha desat: les dades no tenen el format esperat.', 400, { errors });
      await desaEsborrany(x.comu, x.doc);
      return { desat: new Date().toISOString() };
    }
    if (cami === 'publica') return publica();
    if (cami === 'recupera') return recupera(q.get('versio') || '', q.get('esborrany') === '1');
    if (cami === 'versio') { // una versió publicada sencera, per mirar-la (vista ràpida de «Publicar»)
      const id = q.get('versio') || '';
      const v = /^[0-9T-]{19}$/.test(id) ? await jsonDe(G.web, `${dir()}/versions/${id}.json`) : null;
      if (!v || !v.font) throw error('No trobo aquesta versió.', 404);
      return { id: v.id, quan: v.quan, quinzena: v.quinzena, resum: v.resum, font: v.font };
    }
    if (cami === 'fitxer' && cos instanceof Blob) return pujaFitxer(cos, String(q.get('ext') || '').toLowerCase());
    throw error('Des de la web encara no es poden pujar vídeos ni fotografies HEIC: puja’n una captura o un JPEG.', 400);
  }

  /* ---------- entrar i sortir ---------- */
  async function entra() {
    const { h, confirma, avisa } = window.U;
    const camp = h('input', { type: 'password', autocomplete: 'off', spellcheck: false, placeholder: 'github_pat_…' });
    const ok = await confirma({
      titol: 'Entra per editar la web',
      cos: [
        h('p', 'Amb una clau de GitHub, el que publiquis aquí canvia la web del client. L’esborrany es desa al repositori i el pots continuar des de qualsevol ordinador.'),
        h('p.ajuda', 'Clau de tipus «fine-grained» del compte ', h('b', G.o), ', només per al repositori ', h('b', G.r), ', amb el permís «Contents: Read and write». ',
          h('a', { href: 'https://github.com/settings/personal-access-tokens/new', target: '_blank', rel: 'noopener' }, 'Crea-la a GitHub'), '. Es desa només en aquest navegador.'),
        h('label.camp', h('span.camp-etq', 'Clau de GitHub'), camp),
      ],
      accepta: 'Entra',
    });
    const t = camp.value.trim();
    if (!ok || !t) return;
    try { localStorage.setItem(clauToken(), t); } catch { return avisa('Aquest navegador no deixa desar la clau.', true); }
    try {
      const r = await gh('GET', repo(''));
      if (!r) throw error('La clau no veu el repositori.', 404);
      if (r.permissions && !r.permissions.push) throw error('La clau pot llegir el repositori però no hi pot escriure.', 403);
      location.reload();
    } catch (e) {
      try { localStorage.removeItem(clauToken()); } catch { /* res */ }
      avisa(`No s’ha pogut entrar: ${e.message}`, true);
    }
  }
  function surt() { try { localStorage.removeItem(clauToken()); } catch { /* res */ } location.reload(); }

  function franja(usuari) {
    const { h } = window.U;
    const surtB = h('button', { type: 'button' }, 'Surt');
    // en mode servidor, sortir és tancar la sessió de Cloudflare Access
    surtB.addEventListener('click', G.servidor ? () => { location.href = '/cdn-cgi/access/logout'; } : surt);
    document.body.prepend(h('p.demo.connectat', h('b', 'Edició real.'), ` ${G.servidor ? 'Has entrat' : 'Connectat a GitHub'}${usuari ? ` com a ${usuari}` : ''}: l’esborrany es desa al repositori i en publicar canvia la web del client. `, surtB));
  }
  function botoEntra() {
    const p = document.querySelector('p.demo');
    if (!p || p.querySelector('.entra')) return;
    const b = window.U.h('button.entra', { type: 'button' }, G.servidor ? 'Torna a entrar' : 'Entra per editar de debò');
    b.addEventListener('click', G.servidor ? () => location.reload() : entra);
    p.append(b);
  }

  ED.api = async function (metode, cami, cos, extra = '') {
    if (mode === null) {
      await llegeixConfig();
      let qui = null; // mode servidor: qui ha entrat, segons la funció del lloc
      if (G && G.servidor) {
        try {
          qui = await gh('GET', 'sessio');
          // sense la funció (el mateix repositori servit des de GitHub Pages): com abans, amb la clau al navegador
          if (!qui) { G.servidor = false; G.api = 'https://api.github.com'; }
          // amb la funció, cap clau no hi fa res: si en queda una d'abans en aquest navegador, s'esborra
          else try { localStorage.removeItem(clauToken()); } catch { /* res */ }
        } catch (e) {
          if (e.estat !== 401) throw e;
          qui = { caducada: true };
        }
      }
      if (G && (G.servidor || token())) {
        try {
          if (qui && qui.caducada) throw error(CADUCADA, 401);
          await carrega();
          mode = 'github';
          ED.github = true;
          ED.esperaDesat = 2500;
          if (G.servidor) franja(qui.correu || '');
          else gh('GET', 'user').then((u) => franja(u && u.login)).catch(() => franja(''));
        } catch (e) {
          if (e.estat !== 401) throw e;
          // la clau (o la sessió) ha caducat o s'ha retirat: es torna a la demostració i es diu per què
          const servidor = G.servidor;
          if (!servidor) try { localStorage.removeItem(clauToken()); } catch { /* res */ }
          mode = 'altre';
          const x = await anterior(metode, cami, cos, extra);
          if (ED.demo) botoEntra();
          setTimeout(() => window.U.avisa(servidor ? 'La sessió ha caducat: recarrega la pàgina per tornar a entrar i editar de debò.' : 'La clau de GitHub ja no val: torna a entrar per editar de debò.', true), 300);
          return x;
        }
      } else {
        mode = 'altre';
        const x = await anterior(metode, cami, cos, extra);
        if (G && ED.demo) botoEntra();
        return x;
      }
    }
    return mode === 'github' ? fes(cami, cos, extra) : anterior(metode, cami, cos, extra);
  };
})();
