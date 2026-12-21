/* Les accions: la fitxa d'una acció i els blocs per estació que ensenya «Aquesta quinzena».
   No hi ha pantalla de llista pròpia: les accions s'afegeixen i s'obren des de la quinzena,
   cadascuna dins del bloc de l'estació on s'ha fet (els mateixos grups i el mateix ordre que la web). */
(function () {
  const U = window.U;
  const { N, $, $$, h, uid, camp, entrada, area, data, tria, numero, boto, enllac, viu, detalls, avisos, avisa, confirma, demana } = U;
  const ED = window.ED;
  const P = (window.PANTALLES = window.PANTALLES || {});

  const nomQ = (q) => (N.esData(q.inici) && N.esData(q.fi) ? N.nomQuinzena(q) : 'sense dates');
  const estacions = () => ED.comu.ordre.filter((k) => ED.doc.marca.estacions.includes(k));
  const nomEst = (k) => (ED.comu.estacions[k] || { nom: k }).nom;
  function onEs(a) {
    if ((a.estacions || []).length) return a.estacions.map(nomEst).join(' · ');
    if (a.lloc) return (ED.doc.llocs.find((l) => l.id === a.lloc) || { nom: 'Fora d’estació' }).nom;
    return a.totes ? 'Totes les estacions' : 'Sense estació';
  }

  function obre(id) {
    if (ED.pantalla === 'quinzena') ED.sel.yQuinzena = $('#pantalla').scrollTop;
    ED.pantalla = 'accions';
    ED.sel.accio = id;
    ED.pinta({ amunt: true });
    ED.vista.ves({ accio: id });
  }
  /** Torna a la quinzena, al punt de la llista on era. */
  function tanca() {
    ED.sel.accio = null;
    ED.pantalla = 'quinzena';
    ED.pinta({ amunt: true });
    $('#pantalla').scrollTop = ED.sel.yQuinzena || 0;
    ED.vista.ves({ seccio: 'novetats' });
  }
  /** Acció nova. «on» la deixa ja col·locada: { estacions: [k] }, { totes: true } o { totes: true, lloc }. */
  function nova(on) {
    const est = estacions();
    const lloc = on && !(on instanceof Event) ? on : {};
    const a = { id: uid('accio'), tipus: (ED.doc.tipus[0] || {}).id || '', titol: '', text: '', data: '', fins: '', estacions: est.length === 1 ? [est[0]] : [], totes: false, lloc: '', valor: null, mitjans: [], ...lloc };
    ED.doc.accions.push(a);
    ED.canvi();
    obre(a.id);
    const t = $('[data-f="titol"]');
    if (t) t.focus();
  }
  function duplica(a) {
    const b = { ...N.clona(a), id: uid('accio'), data: '', fins: '', valor: null, mitjans: [] };
    // les xifres lliures es copien amb el nom i sense el valor
    if (Array.isArray(b.metriques)) b.metriques = b.metriques.map((x) => ({ ...x, valor: null }));
    ED.doc.accions.push(b);
    ED.canvi();
    obre(b.id);
    avisa('Còpia creada sense data, xifra ni fotografies: posa-hi les d’aquesta vegada.');
  }
  async function esborra(a) {
    const ok = await confirma({ titol: 'Esborra l’acció', cos: h('p', `«${N.net(a.titol) || 'Acció sense títol'}» deixarà de sortir a la web quan publiquis. Ho pots desfer amb «Desfés».`), accepta: 'Esborra', perill: true });
    if (!ok) return;
    ED.doc.accions = ED.doc.accions.filter((x) => x.id !== a.id);
    for (const v of Object.values(ED.doc.quinzenes || {})) if (v.portada && v.portada.accio === a.id) delete v.portada;
    ED.canvi();
    if (ED.pantalla === 'accions') tanca(); else ED.pinta();
    avisa('Acció esborrada. Pots desfer-ho amb «Desfés».');
  }

  /* ---------- files de la llista ---------- */
  /** Quines accions tenen alguna cosa pendent, segons la revisió. */
  function problemes() {
    const p = new Map();
    for (const x of ED.revisio()) if (x.ves && x.ves.p === 'accions' && x.ves.id && x.nivell !== 'nota' && p.get(x.ves.id) !== 'bloqueja') p.set(x.ves.id, x.nivell);
    return p;
  }
  /** Fotografies i vídeos d'una acció, en paraules. */
  function mitjansDe(a) {
    const de = (tipus) => (a.mitjans || []).filter((f) => f.tipus === tipus).length;
    return [de('imatge') ? N.quants(de('imatge'), 'fotografia', 'fotografies') : null, de('video') ? N.quants(de('video'), 'vídeo', 'vídeos') : null];
  }
  /** Una fila. Dins del bloc d'una estació (o.grup) no repeteix on és: només diu si l'acció també surt en una altra.
      «Duplica» i «Esborra» són a la fitxa de l'acció: aquí, una acció de dues estacions surt dues vegades. */
  function fila(a, T, pendents, o = {}) {
    const t = T.get(a.tipus);
    const p = pendents.get(a.id);
    const titol = N.net(a.titol) || 'Acció sense títol';
    const altres = o.grup ? (a.estacions || []).filter((k) => k !== o.grup).map(nomEst) : [];
    const meta = [
      t ? t.nom : 'Sense tipus',
      N.esData(a.data) ? N.interval(a.data, N.esData(a.fins) ? a.fins : '') : 'sense data',
      o.grup === undefined ? onEs(a) : null,
      ...mitjansDe(a),
      altres.length ? `també a ${N.llista(altres)}` : null,
    ].filter(Boolean).join(' · ');
    // la xifra d'una acció de dues estacions és una de sola: s'escriu alhora a les dues caselles
    const xifra = numero(a, 'valor', { f: `valor-${a.id}`, placeholder: '—', despres: (v) => { for (const x of $$(`[data-f="valor-${a.id}"]`)) if (x !== xifra) x.value = U.escriuNumero(v); } });
    xifra.setAttribute('aria-label', `${t ? t.etiqueta : 'Xifra'}: ${titol}`);
    return h('li.fila', { class: p || '', dataset: { f: `a-${a.id}` } },
      h('button.fila-titol', { type: 'button', onclick: () => obre(a.id) },
        h('b', titol),
        h('span', meta),
        p ? h('i', p === 'bloqueja' ? 'Li falta alguna cosa per publicar' : 'Té un avís') : null),
      h('label.fila-xifra', xifra, h('span', { title: t ? t.unitat : null }, t ? t.unitat : '')),
      boto('Edita', () => obre(a.id), { classe: 'fila-edita', aria: `Edita «${titol}»` }));
  }
  /** Llista plana, per data (accions d'altres quinzenes). */
  function llista(l) {
    const T = new Map(ED.doc.tipus.map((t) => [t.id, t]));
    const pendents = problemes();
    return h('ol.files', l.map((a) => fila(a, T, pendents)));
  }

  let espia = null; // l'escolta del desplaçament de l'índex: se'n fa una de nova cada vegada que es pinta
  /** Les accions d'una quinzena en blocs, com a la web: un per cada estació de la marca (també les que
      encara no en tenen cap, per poder-n'hi afegir), un per cada lloc de fora d'estació amb accions i
      un per a les comunes. A dalt, un índex per saltar a cada bloc. */
  function perEstacio(l) {
    const { comu, doc } = ED;
    const T = new Map(doc.tipus.map((t) => [t.id, t]));
    const pendents = problemes();
    const est = estacions();
    const te = N.textos({ marca: doc.marca, textos: doc.textos });
    const sense = (a) => !(a.estacions || []).length;
    const teLloc = (a) => !!a.lloc && doc.llocs.some((x) => x.id === a.lloc);
    const grups = est.map((k) => ({ clau: k, nom: nomEst(k), meta: (comu.estacions[k] || {}).comarca || '', accions: l.filter((a) => (a.estacions || []).includes(k)), grup: k, on: { estacions: [k] } }));
    // els llocs de fora d'estació que té la marca també tenen bloc, encara que aquesta quinzena no hi hagi res
    for (const ll of doc.llocs) grups.push({ clau: `lloc-${ll.id}`, nom: ll.nom, meta: 'Fora d’estació', accions: l.filter((a) => sense(a) && a.totes && a.lloc === ll.id), on: { estacions: [], totes: true, lloc: ll.id } });
    const comunes = l.filter((a) => sense(a) && a.totes && !teLloc(a));
    if (est.length > 1 || comunes.length) grups.push({ clau: 'totes', nom: te('nov.grupComu'), meta: 'Newsletters, sortejos i accions comunes', accions: comunes, on: { estacions: [], totes: true } });
    // dins de cada bloc, el mateix ordre que a la web (js/model.js, grups): primer les que tenen fotografies o vídeo, després per data
    const teMitjans = (a) => ((a.mitjans || []).length ? 1 : 0);
    for (const g of grups) g.accions = [...g.accions].sort((a, b) => teMitjans(b) - teMitjans(a) || (a.data || '').localeCompare(b.data || ''));
    // cap acció no es pot quedar sense bloc: les que no diuen on s'han fet van a dalt de tot
    const posades = new Set(grups.flatMap((g) => g.accions));
    const soltes = l.filter((a) => !posades.has(a));
    if (soltes.length) grups.unshift({ clau: 'sense', nom: 'Falta dir on s’han fet', meta: 'Obre-les i marca’n l’estació: sense això no es poden publicar.', accions: soltes, classe: 'falta' });

    // el dibuix de corbes de nivell de l'estació, el mateix que la web posa al seu bloc (el pinta editor.css)
    const corbes = (g) => { const c = g.grup && (comu.estacions[g.grup] || {}).corbes; return c ? `--corbes:url("${new URL(`../${c}`, location.href).href}")` : null; };
    const bloc = (g) => h('section.est', { class: `${g.classe || ''} ${g.accions.length ? '' : 'buida'}`, style: corbes(g), dataset: { f: `g-${g.clau}` } },
      h('header.est-cap',
        h('div.est-nom', h('h3', g.nom), g.meta ? h('span', g.meta) : null),
        g.clau === 'sense' ? null : h('span.est-compte', g.accions.length ? N.quants(g.accions.length, 'acció', 'accions') : 'Cap acció'),
        g.on ? boto('Afegeix-hi una acció', () => nova(g.on), { classe: 'afegeix', f: `nova-${g.clau}`, aria: `Afegeix una acció: ${g.nom}` }) : null),
      g.accions.length ? h('ol.files', g.accions.map((a) => fila(a, T, pendents, { grup: g.grup || '' }))) : null);
    const blocs = grups.map(bloc);
    const pantalla = $('#pantalla');
    // l'índex queda enganxat a dalt mentre es passa per les accions: porta a cada bloc i marca el que es té al davant
    const ves = (i) => {
      const d = blocs[i].getBoundingClientRect().top - pantalla.getBoundingClientRect().top;
      pantalla.scrollTo({ top: pantalla.scrollTop + d - index.offsetHeight - 6, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      ED.vista.ves({ seccio: `g-${grups[i].clau}` }); // la web dona el mateix nom a cada grup
    };
    const index = h('nav.est-index', { 'aria-label': 'Ves al bloc d’una estació' },
      grups.map((g, i) => h('button', { type: 'button', class: `${g.classe || ''} ${g.accions.length ? '' : 'buida'}`, onclick: () => ves(i) }, g.nom, h('b', String(g.accions.length)))));
    if (espia) espia.abort();
    espia = new AbortController();
    pantalla.addEventListener('scroll', () => {
      if (!index.isConnected) return;
      // el bloc que «es té al davant» el decideix la vista prèvia (ED.vista.blocAlDavant), que és qui el marca
      // a la web: així l'índex i el requadre blau diuen sempre el mateix
      const on = blocs.indexOf(ED.vista.blocAlDavant());
      [...index.children].forEach((b, i) => { if (i === on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    }, { passive: true, signal: espia.signal });
    return [index, blocs];
  }
  /** Una fila dels desplegables «Activacions» i «Comunicació» de «Aquesta quinzena»: el que la web en
      ensenya sense clicar (data, estació, xifres; o les històries i els seus dies) i, en clicar, la fitxa. */
  function filaBloc(a, k) {
    const T = new Map(ED.doc.tipus.map((t) => [t.id, t]));
    const t = T.get(a.tipus);
    const p = problemes().get(a.id);
    const titol = N.net(a.titol) || (k === 'comunicacio' ? 'Publicació sense títol' : 'Activació sense títol');
    const quan = N.esData(a.data) ? N.interval(a.data, N.esData(a.fins) ? a.fins : '') : 'sense data';
    let meta;
    if (k === 'comunicacio') {
      const n = (a.mitjans || []).filter((m) => m.publica !== false).length;
      const d = diesDe(a);
      meta = [quan, n ? `${N.quants(n, 'història', 'històries')}${d.length ? ` (${d.map(N.curta).join(', ')})` : ''}` : 'falta pujar-hi les captures: sense captures no surt a la web'];
    } else {
      const x = resumXifres(a, t);
      meta = [quan, onEs(a), x.length ? x.join(' · ') : 'sense xifres', ...mitjansDe(a)];
    }
    return h('li.fila', { class: p || '', dataset: { f: `a-${a.id}` } },
      h('button.fila-titol', { type: 'button', onclick: () => obre(a.id) },
        h('b', titol), h('span', meta.filter(Boolean).join(' · ')),
        p ? h('i', p === 'bloqueja' ? 'Li falta alguna cosa per publicar' : 'Té un avís') : null),
      boto('Edita', () => obre(a.id), { classe: 'fila-edita', aria: `Edita «${titol}»` }));
  }

  /* ---------- fitxa d'una acció ---------- */
  function onCau(a) {
    const { comu, doc } = ED;
    const Q = comu.quinzenes;
    const T = comu.temporada;
    const M = Math.max(0, ED.idx(doc.quinzena));
    if (!N.esData(a.data)) return 'Tria el dia: sense data no surt a la web.';
    if (a.data < T.inici || a.data > T.fi) return `Aquesta data és fora de la temporada (${N.curta(T.inici)} – ${N.curta(T.fi)}).`;
    const i = ED.qDe(a.data);
    if (i > M) return `Cau a la quinzena ${nomQ(Q[i])}: no sortirà a la web fins que es publiqui aquella quinzena.`;
    return i === M ? `Cau a la quinzena que prepares (${nomQ(Q[i])}): sortirà a la web.`
      : `Cau a una quinzena anterior (${nomQ(Q[i])}): la web quinzenal no l’ensenya; es guarda per al report de final de temporada.`;
  }

  /** Els dies del període, un botó per dia: la data es tria amb un clic, sense haver de buscar el mes al
      calendari del navegador (que s'obre al mes d'avui, no al del període). El camp de data queda a sota
      per a una data de fora del període. */
  function tiraDies(a, clau, q, o = {}) {
    if (!N.esData(q.inici) || !N.esData(q.fi) || q.fi < q.inici) return null;
    const n = N.diesEntre(q.inici, q.fi) + 1;
    if (n > 31) return null;
    const dies = Array.from({ length: n }, (_, i) => N.mesDia(q.inici, i));
    const SETMANA = ['dg', 'dl', 'dt', 'dc', 'dj', 'dv', 'ds'];
    const mesos = [...new Set(dies.map((d) => d.slice(0, 7)))];
    const nomMes = (ym) => new Intl.DateTimeFormat('ca', { month: 'long', timeZone: 'UTC' }).format(new Date(`${ym}-01T00:00:00Z`));
    return h('div.dies', { role: 'group', 'aria-label': o.nom || 'Dies del període', dataset: { f: `dies-${clau}` } },
      mesos.map((ym) => h('div.dies-mes', h('span.dies-nom', nomMes(ym)),
        h('div.dies-fila', dies.filter((d) => d.startsWith(ym)).map((d) => {
          const fora = !!o.min && d < o.min;
          return h('button', { type: 'button', disabled: fora, 'aria-pressed': a[clau] === d ? 'true' : 'false', title: N.llarga ? N.llarga(d) : d,
            onclick: () => { a[clau] = a[clau] === d && o.buida ? '' : d; if (clau === 'data' && N.esData(a.fins) && a.fins < a.data) a.fins = ''; ED.canvi(); ED.pinta(); } },
          h('small', SETMANA[new Date(`${d}T00:00:00Z`).getUTCDay()]), String(Number(d.slice(8))));
        })))));
  }

  function llocBloc(a) {
    const est = estacions();
    const unica = est.length === 1;
    const mode = (a.estacions || []).length ? 'estacions' : a.lloc ? 'fora' : a.totes && !unica ? 'totes' : 'estacions';
    async function nouLloc() {
      const r = await demana({ titol: 'Lloc fora d’estació', camps: [{ clau: 'nom', etiqueta: 'Nom del lloc', placeholder: 'Per exemple: Hotel de la vall' }] });
      if (!r) return null;
      const l = { id: uid('lloc'), nom: r.nom };
      ED.doc.llocs.push(l);
      return l.id;
    }
    async function posa(m) {
      if (m === 'estacions') { a.totes = false; a.lloc = ''; a.estacions = unica ? [est[0]] : []; }
      if (m === 'totes') { a.estacions = []; a.totes = true; a.lloc = ''; }
      if (m === 'fora') {
        const id = (ED.doc.llocs[0] || {}).id || (await nouLloc());
        if (id) { a.estacions = []; a.totes = true; a.lloc = id; }
      }
      ED.canvi();
      ED.pinta();
    }
    const radio = (valor, text) => h('label.casella', h('input', { type: 'radio', name: 'on', checked: mode === valor, onchange: () => posa(valor), dataset: { f: `on-${valor}` } }), h('span', text));
    const marca = (k) => h('label.casella', h('input', {
      type: 'checkbox', checked: a.estacions.includes(k), dataset: { f: `est-${k}` },
      onchange: (ev) => { const s = new Set(a.estacions); if (ev.target.checked) s.add(k); else s.delete(k); a.estacions = est.filter((x) => s.has(x)); a.totes = false; a.lloc = ''; ED.canvi(); },
    }), h('span', nomEst(k)));
    const llocs = h('select', {
      'aria-label': 'Lloc',
      onchange: async () => { if (llocs.value === '+') { const id = await nouLloc(); if (id) a.lloc = id; } else a.lloc = llocs.value; ED.canvi(); ED.pinta(); },
    }, ED.doc.llocs.map((l) => h('option', { value: l.id, selected: a.lloc === l.id }, l.nom)), h('option', { value: '+' }, 'Afegeix un lloc…'));
    return [
      h('div.opcions', { role: 'radiogroup', 'aria-label': 'On s’ha fet' },
        radio('estacions', unica ? `A ${nomEst(est[0])}` : 'A estacions concretes'), unica ? null : radio('totes', 'A totes les estacions'), radio('fora', 'Fora d’estació')),
      mode === 'estacions' && !unica ? [h('div.opcions.sagnat.tria-estacions', est.map(marca)), h('p.ajuda', 'Si s’ha fet en més d’una estació, marca-les totes: l’acció sortirà al bloc de cadascuna, aquí i a la web.')] : null,
      mode === 'totes' ? h('p.ajuda', 'Per a newsletters, sortejos i accions que no són de cap estació concreta. A la web surten en un grup propi, després de les estacions.') : null,
      mode === 'fora' ? [camp('Lloc', llocs, { classe: 'en-linia' }), h('p.ajuda', 'A la web surt en un grup amb el nom del lloc, després de les estacions.')] : null,
    ];
  }

  /* ---------- xifres d'una activació ---------- */
  /** «41.300» o «3,5» → número; qualsevol altra cosa («Tot el dia», «12 %») es desa com a text. */
  function llegeixLliure(text) {
    const t = String(text).trim();
    if (!t) return null;
    const n = U.llegeixNumero(t);
    if (n != null && !Number.isNaN(n)) return n;
    const d = U.llegeixNumero(t, true);
    return Number.isNaN(d) ? t : d;
  }
  const escriuLliure = (v) => (v == null ? '' : typeof v === 'number' ? (Number.isInteger(v) ? N.fmt(v) : N.dec(v)) : String(v));
  /** Les xifres que la web posa a la dreta de la fila: la principal (amb la unitat del tipus) i les lliures, fins a quatre. */
  function resumXifres(a, t) {
    const l = [];
    if (a.valor > 0) l.push(`${N.fmt(a.valor)} ${t ? t.unitat : ''}`.trim());
    for (const x of Array.isArray(a.metriques) ? a.metriques : []) {
      if (!x || x.valor == null || String(x.valor).trim() === '') continue;
      l.push([escriuLliure(x.valor), x.nom, x.unitat].filter((y) => N.net(y)).join(' '));
    }
    return l.slice(0, 4);
  }
  /** Dies de les històries d'una publicació: el de cada captura o, si no en té, el de la publicació. */
  const diesDe = (a) => [...new Set((a.mitjans || []).filter((m) => m.publica !== false).map((m) => (N.esData(m.data) ? m.data : a.data)).filter(N.esData))].sort();
  const blocDe = (a) => { const t = ED.doc.tipus.find((x) => x.id === a.tipus); return t && (t.bloc === 'comunicacio' || t.bloc === 'activacio') ? t.bloc : (a.estacions || []).length ? 'activacio' : 'comunicacio'; };

  function xifres(a, t) {
    const lliures = () => (Array.isArray(a.metriques) ? a.metriques : []);
    const max = () => 4 - (a.valor > 0 ? 1 : 0);
    const fila = (x, i) => {
      const val = h('input', { type: 'text', value: escriuLliure(x.valor), placeholder: '41.300 o «Tot el dia»', dataset: { f: `met-v-${i}` } });
      val.addEventListener('input', () => { x.valor = llegeixLliure(val.value); ED.canvi(); });
      val.addEventListener('blur', () => { val.value = escriuLliure(x.valor); });
      return h('div.met-fila',
        camp('Què és', entrada(x, 'nom', { f: `met-n-${i}`, placeholder: 'Abast a xarxes', max: 40 })),
        camp('Xifra o text', val),
        camp('Unitat (opcional)', entrada(x, 'unitat', { placeholder: 'persones', max: 24 })),
        boto('Treu', () => { a.metriques.splice(i, 1); if (!a.metriques.length) delete a.metriques; ED.canvi(); ED.pinta(); }, { classe: 'discret', aria: `Treu la xifra ${i + 1}` }));
    };
    const afegeix = () => {
      if (lliures().length >= max()) return avisa('La fila de la web n’ensenya quatre xifres com a màxim, la principal inclosa.', true);
      (a.metriques = lliures()).push({ nom: '', valor: null, unitat: '' });
      ED.canvi(); ED.pinta();
      const c = $$('[data-f^="met-n-"]').pop();
      if (c) c.focus();
    };
    return [
      h('p.ajuda', 'Surten a la dreta de la fila, a la web, fins a quatre. Totes són opcionals: si no n’hi ha cap, la dreta queda buida.'),
      camp(t ? `${t.etiqueta} (xifra principal)` : 'Xifra principal', numero(a, 'valor', { f: 'valor', despres: () => ED.refresca() }), { classe: 'curt', ajuda: t ? `En ${t.unitat}. Surt la primera.` : 'Tria primer el tipus.' }),
      lliures().map(fila),
      h('div.p-botons', boto('Afegeix una xifra', afegeix, { f: 'afegeix-xifra' })),
      viu(() => { const x = resumXifres(a, t); return h('p.met-web', h('b', 'A la web: '), x.length ? x.join(' · ') : 'cap xifra'); }),
    ];
  }

  /** La data que es proposa per a una captura: el dia del fitxer si cau dins del període; si no, el de la publicació. */
  function dataCaptura(a) {
    return (f) => {
      const q = ED.q();
      const d = f && f.lastModified ? new Date(f.lastModified) : null;
      const iso = d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '';
      if (N.esData(iso) && iso >= q.inici && iso <= q.fi) return iso;
      return N.esData(a.data) ? a.data : '';
    };
  }

  /** El desplegable de tipus acaba amb «Afegeix un tipus…»: el PM en crea un de nou sense sortir de la fitxa
      (com «Afegeix un format…» als suports). El tipus nou queda al desplegable de la web des d'on es crea. */
  function triaTipus(a, opcions, k, perBlocs) {
    const ara = String(a.tipus || '');
    const llista = opcions.some(([v]) => String(v) === ara) ? opcions : [[ara, '— Tria —'], ...opcions];
    const el = h('select', { dataset: { f: 'tipus' } }, llista.map(([v, t]) => h('option', { value: v, selected: ara === String(v) }, t)), h('option', { value: '+' }, 'Afegeix un tipus…'));
    el.addEventListener('change', async () => {
      if (el.value !== '+') { a.tipus = el.value; ED.canvi(); ED.pinta(); return; }
      const com = perBlocs && k === 'comunicacio';
      // la xifra d'una publicació no surt a la web quinzenal: només se'n demana el nom
      const r = await demana({
        titol: !perBlocs ? 'Tipus d’acció nou' : com ? 'Tipus de comunicació nou' : 'Tipus d’activació nou',
        text: `Queda a la llista per a les properes vegades${perBlocs ? ` i surt al desplegable «${com ? 'Comunicació' : 'Activacions'}» de la web` : ''}. Es pot retocar a «Configuració».`,
        camps: [{ clau: 'nom', etiqueta: 'Nom', placeholder: com ? 'Blog, notificació, web d’FGC…' : 'Tast, taller, cursa…' },
          ...(com ? [] : [{ clau: 'etiqueta', etiqueta: 'Què compta la seva xifra', valor: 'Participants' }, { clau: 'unitat', etiqueta: 'Unitat, en minúscules', valor: 'participants' }])],
      });
      if (!r) { el.value = ara; return; }
      // si ja n'hi ha un amb aquest nom, es tria aquell: no es duplica
      const igual = ED.doc.tipus.find((t) => N.net(t.nom).toLowerCase() === r.nom.toLowerCase());
      const t = igual || { id: uid('tipus'), nom: r.nom, etiqueta: r.etiqueta || 'Impressions', unitat: r.unitat || 'impressions', ...(perBlocs ? { bloc: com ? 'comunicacio' : 'activacio' } : {}) };
      if (!igual) ED.doc.tipus.push(t);
      a.tipus = t.id;
      ED.canvi();
      ED.pinta();
      avisa(igual ? `Ja hi havia el tipus «${t.nom}»: és el que ha quedat triat.` : `Tipus «${t.nom}» afegit.`);
    });
    return el;
  }

  function fitxa(arrel, a) {
    const { comu, doc } = ED;
    const T = comu.temporada;
    const t = doc.tipus.find((x) => x.id === a.tipus);
    const M = Math.max(0, ED.idx(doc.quinzena));
    const q = comu.quinzenes[M];
    const veu = ED.veuDe(q.id);
    const esDeLaQuinzena = N.esData(a.data) && ED.qDe(a.data) === M;
    const perBlocs = !!(window.HERO && (window.HERO.de(doc.marca.id) || {}).blocs);
    const k = blocDe(a);
    const com = perBlocs && k === 'comunicacio';
    const act = perBlocs && k === 'activacio';
    const nomBloc = com ? 'Publicació' : act ? 'Activació' : 'Acció';
    // la capçalera diu sempre quina acció és i de quina estació: es refà mentre s'escriu
    const titol = viu(() => N.net(a.titol) || `${nomBloc} sense títol`, 'h1');
    titol.dataset.f = 'accio';
    // el tipus diu a quin desplegable surt: Activacions o Comunicació
    const opcions = doc.tipus.map((x) => [x.id, perBlocs ? `${x.bloc === 'comunicacio' ? 'Comunicació' : 'Activació'} · ${x.nom}` : x.nom]);
    const galeria = U.galeria({
      troba: () => ED.doc.accions.find((x) => x.id === a.id),
      portada: esDeLaQuinzena && !perBlocs ? {
        es: (m) => !!veu.portada && veu.portada.accio === a.id && veu.portada.src === m.src,
        posa: (m) => { veu.portada = { accio: a.id, src: m.src, x: 50, y: 50 }; ED.canvi(); ED.pinta(); avisa('És la fotografia de portada. L’enquadrament s’ajusta a «Aquesta quinzena», a «Portada».'); },
      } : null,
      ...(com ? {
        dataCaptura: dataCaptura(a), min: q.inici, max: q.fi,
        afegeix: 'Afegeix captures', buit: 'Encara no hi ha cap captura. Cada captura que hi afegeixis és una història a la web.',
      } : {}),
    });
    // el camp de data a mà s'obre sol quan fa falta: l'acció dura més d'un dia o és de fora del període
    if (N.esData(a.fins) || (N.esData(a.data) && (a.data < q.inici || a.data > q.fi))) ED.sel.oberts.add(`data-ma-${a.id}`);
    arrel.append(
      h('p.torna', enllac('← Torna a la quinzena', tanca)),
      h('header.p-cap', viu(() => `${nomBloc} · ${onEs(a)}`, 'p.p-sobre'), titol,
        h('div.p-botons', boto('Duplica', () => duplica(a)), boto('Esborra', () => esborra(a), { classe: 'perill-suau' }))),
      viu(() => avisos(ED.revisio().filter((x) => x.ves && x.ves.p === 'accions' && x.ves.id === a.id))),
      h('section.bloc',
        camp(perBlocs ? 'Tipus (diu a quin desplegable surt)' : 'Tipus d’acció', triaTipus(a, opcions, k, perBlocs)),
        camp('Títol', entrada(a, 'titol', { f: 'titol', max: 120 }), { ajuda: com ? 'Surt damunt de les captures, amb el dia.' : 'És el que el client veu sense haver de clicar.' }),
        com ? null : camp(act ? 'Subtítol' : 'Text', area(a, 'text', { files: 3, f: 'text-accio' }), { ajuda: 'Una o dues frases: què s’ha fet. Es veu en desplegar l’acció.' }),
        h('div.quan', { dataset: { f: 'quan' } },
          h('span.camp-nom', com ? 'Dia de publicació' : 'Dia de l’activació'),
          h('p.ajuda', `Clica el dia. Són els del període (${N.esData(q.inici) && N.esData(q.fi) ? `${N.curta(q.inici)} – ${N.curta(q.fi)}` : 'sense dates'}).`),
          tiraDies(a, 'data', q, { nom: 'Dia' }),
          viu(() => onCau(a), 'p.ajuda'),
          detalls(`data-ma-${a.id}`, com ? 'Una altra data' : 'Dura més d’un dia, o és d’una altra data',
            [h('div.parell',
              camp(com ? 'Dia de publicació' : 'Data', data(a, 'data', { f: 'data', min: T.inici, max: T.fi, repinta: true })),
              com ? h('div') : camp('Fins al (si dura més d’un dia)', data(a, 'fins', { f: 'fins', min: N.esData(a.data) ? a.data : T.inici, max: T.fi, repinta: true })))],
            { classe: 'grup' }))),
      h('section.bloc', { dataset: { f: 'on' } }, h('h2', 'On s’ha fet'), llocBloc(a),
        act ? h('p.ajuda', 'L’estació surt a la fila, a la web, i a la capçalera del desplegable «Activacions».') : null),
      com ? h('section.bloc', { dataset: { f: 'captures' } },
        h('div.bloc-cap', h('h2', 'Captures (històries)'), viu(() => {
          const n = (a.mitjans || []).filter((m) => m.publica !== false).length;
          const d = diesDe(a);
          return n ? `${N.quants(n, 'història', 'històries')} · ${d.length === 1 ? 'el' : 'els dies'} ${N.llista(d.map(N.curta))}` : 'cap història';
        }, 'p.compte')),
        h('p.ajuda', 'Cada captura és una història: sis captures, sis històries. El dia de cada una posa el punt al calendari de la web. Les pots arrossegar totes alhora.'),
        galeria) : null,
      act || !perBlocs ? h('section.bloc', { dataset: { f: 'xifres' } }, h('h2', act ? 'Xifres' : 'Xifra'),
        act ? xifres(a, t) : camp(t ? t.etiqueta : 'Xifra', numero(a, 'valor', { f: 'valor' }), { classe: 'curt', ajuda: t ? `En ${t.unitat}. Si encara no la tens, deixa-la en blanc: la revisió t’ho recordarà.` : 'Tria primer el tipus d’acció.' })) : null,
      com ? detalls('xifra-com', [h('span', 'Xifra per al report final (opcional)'), viu(() => (a.valor > 0 ? `${N.fmt(a.valor)} ${t ? t.unitat : ''}` : 'sense xifra'), 'span.compte')],
        [h('p.ajuda', 'La web quinzenal no l’ensenya: es guarda per al report de final de temporada.'), camp(t ? t.etiqueta : 'Xifra', numero(a, 'valor', { f: 'valor' }), { classe: 'curt' })], { classe: 'bloc' }) : null,
      com ? null : h('section.bloc', { dataset: { f: 'fotos' } }, h('h2', 'Fotografies i vídeo'),
        act ? h('p.ajuda', 'Surten en desplegar l’activació, en una tira que es desplaça si no hi caben.') : null, galeria),
      h('div.p-botons', boto('Fet: torna a la quinzena', tanca, { classe: 'principal', f: 'fet' })),
    );
  }

  ED.acc = { nova, obre, llista, perEstacio, filaBloc, blocDe, diesDe, resumXifres };

  P.accions = function (arrel) {
    const a = ED.sel.accio && ED.doc.accions.find((x) => x.id === ED.sel.accio);
    if (a) return fitxa(arrel, a);
    ED.sel.accio = null;
    ED.pantalla = 'quinzena';
    return P.quinzena(arrel);
  };
})();
