/* «Publicar»: un camí de tres passos (revisa, mira què canvia, publica), les versions publicades plegades
   i la vista ràpida de cadascuna: la web tal com es va publicar, amb activacions i comunicació desplegades. */
(function () {
  const U = window.U;
  const { N, h, $, boto, enllac, viu, detalls, avisa, confirma } = U;
  const ED = window.ED;
  const P = (window.PANTALLES = window.PANTALLES || {});

  const nomQ = (id) => { const q = ED.comu.quinzenes.find((x) => x.id === id); return q && N.esData(q.inici) && N.esData(q.fi) ? N.nomQuinzena(q) : ''; };
  const quan = (iso) => { const d = new Date(iso); return `${d.toLocaleDateString('ca', { day: 'numeric', month: 'long', year: 'numeric' })}, ${d.toLocaleTimeString('ca', { hour: '2-digit', minute: '2-digit' })}`; };

  function revisio() {
    const r = ED.revisio();
    const de = (n) => r.filter((x) => x.nivell === n);
    const b = de('bloqueja');
    const a = de('avisa');
    const n = de('nota');
    const grup = (titol, items, classe) => (items.length ? h('div.revisio-grup', { class: classe }, h('h3', titol), U.avisos(items, { ves: true })) : null);
    return [
      !b.length && !a.length ? h('p.tot-be', 'Tot a punt: no falta res.') : null,
      grup(`Cal resoldre-ho abans de publicar (${b.length})`, b, 'bloqueja'),
      grup(`Convé mirar-ho (${a.length}) · no impedeix publicar`, a, 'avisa'),
      grup('Per saber-ho', n, 'nota'),
    ];
  }

  /** Els canvis, en frases. Si n'hi ha molts, els primers i la resta plegada: el botó de publicar no ha de quedar lluny. */
  function canvis() {
    if (!ED.hiHaCanvis()) return h('p.ajuda', 'L’esborrany és igual que la versió publicada: no hi ha res per publicar.');
    const c = ED.canvisWeb();
    const ul = (l) => h('ul.canvis', l.map((t) => h('li', t)));
    if (!c.length) return h('p.ajuda', ED.publicat ? 'Canvis menors que no tenen frase pròpia.' : 'Serà la primera versió que veurà el client.');
    return c.length <= 6 ? ul(c) : [ul(c.slice(0, 5)), detalls('canvis-resta', `I ${N.quants(c.length - 5, 'canvi més', 'canvis més')}`, ul(c.slice(5)), { classe: 'grup' })];
  }

  async function publica() {
    const r = ED.revisio();
    if (r.some((x) => x.nivell === 'bloqueja') || !ED.hiHaCanvis()) return;
    const av = r.filter((x) => x.nivell === 'avisa');
    const ok = await confirma({
      titol: `Publica la quinzena ${nomQ(ED.doc.quinzena)}`,
      cos: [h('p', 'El client veurà aquests canvis:'), h('ul.canvis', ED.canvisWeb().map((t) => h('li', t))),
        av.length ? h('p.dialeg-avis', `Hi ha ${N.quants(av.length, 'avís', 'avisos')} que no impedeixen publicar.`) : null,
        h('p.ajuda', 'La versió que hi ha ara es guarda: hi podràs tornar.')],
      accepta: 'Publica',
    });
    if (!ok) return;
    try {
      await ED.desaAra();
      const x = await ED.api('POST', 'publica');
      ED.posa({ publicat: x.publicat, versions: x.versions });
      ED.sel.acabaDePublicar = { falten: x.falten || [] };
      ED.despresDePublicar();
      avisa(x.avis || 'Publicat. La web del client ja ensenya aquesta versió.');
      ED.pinta({ amunt: true });
      return;
    } catch (e) {
      avisa(`No s’ha publicat: ${e.message}${e.dades && e.dades.bloqueja ? ` ${e.dades.bloqueja[0]}` : ''}`, true);
    }
    ED.pinta();
  }

  async function recupera(v) {
    const tambe = h('input', { type: 'checkbox' });
    const ok = await confirma({
      titol: 'Torna a aquesta versió',
      cos: [h('p', `El client tornarà a veure la web tal com es va publicar el ${quan(v.quan)} (quinzena ${nomQ(v.quinzena)}).`),
        h('p', 'El teu esborrany no es toca: hi pots continuar treballant i tornar a publicar quan vulguis.'),
        h('label.casella', tambe, h('span', 'Torna també l’esborrany a aquella versió (es perden els canvis que no has publicat)'))],
      accepta: 'Torna-hi',
    });
    if (!ok) return;
    try {
      await ED.desaAra();
      const x = await ED.api('POST', 'recupera', null, `&versio=${encodeURIComponent(v.id)}${tambe.checked ? '&esborrany=1' : ''}`);
      ED.posa({ publicat: x.publicat, versions: x.versions });
      if (x.esborrany) { ED.posa({ comu: x.esborrany.comu, doc: x.esborrany.doc }); ED.reinicia(); ED.vista.envia(); } else ED.despresDePublicar();
      ED.sel.acabaDePublicar = null;
      avisa(`El client torna a veure la versió del ${quan(v.quan)}.${x.avis ? ` ${x.avis}` : ''}`);
    } catch (e) {
      avisa(`No s’ha pogut tornar a la versió: ${e.message}`, true);
    }
    ED.pinta();
  }

  async function descarta() {
    const pub = ED.publicat;
    if (!pub) return;
    const ok = await confirma({
      titol: 'Descarta els canvis de l’esborrany',
      cos: [h('p', `L’esborrany tornarà a ser igual que la versió publicada el ${quan(pub.quan)}. Es perden tots els canvis que no has publicat.`), h('p', 'Això no es pot desfer.')],
      accepta: 'Descarta els canvis', perill: true,
    });
    if (!ok) return;
    try {
      await ED.desaAra();
      const x = await ED.api('POST', 'recupera', null, `&versio=${encodeURIComponent(pub.versio)}&esborrany=1`);
      ED.posa({ publicat: x.publicat, versions: x.versions, comu: x.esborrany.comu, doc: x.esborrany.doc });
      ED.sel.accio = null;
      ED.reinicia();
      ED.vista.envia();
      avisa('L’esborrany torna a ser igual que la versió publicada.');
    } catch (e) {
      avisa(`No s’han pogut descartar els canvis: ${e.message}`, true);
    }
    ED.pinta();
  }

  async function puja() {
    const ok = await confirma({ titol: 'Puja la web al núvol', cos: h('p', 'Es pujarà al servidor la versió publicada. A partir d’aquell moment és la que veu el client.'), accepta: 'Puja-la' });
    if (!ok) return;
    ED.sel.pujant = true; ED.pinta();
    try {
      const x = await ED.api('POST', 'puja');
      ED.sel.pujada = { ok: true, text: x.sortida || 'Fet.' };
      avisa('La web s’ha pujat al núvol.');
    } catch (e) {
      ED.sel.pujada = { ok: false, text: (e.dades && e.dades.sortida) || e.message };
      avisa('No s’ha pogut pujar la web al núvol.', true);
    }
    ED.sel.pujant = false; ED.pinta();
  }

  /* ---------- vista ràpida d'una versió publicada ----------
     Com el «cop d'ull» del Finder: es clica una versió (o espai amb la fila triada) i s'obre la web tal com es va
     publicar, en una sola pàgina que es pot recórrer. Esc o espai la tanquen; les fletxes passen de versió. */
  const AMPLADA = 1440;
  const mirada = { d: null, dalt: null, marc: null, frame: null, llest: false, v: null, dades: null, cau: new Map(), torn: 0, origen: null };
  const llista = () => ED.versions || [];
  const fontDe = async (v) => {
    if (v.actual && ED.publicat && ED.publicat.versio === v.id && ED.publicat.font) return ED.publicat.font;
    if (!mirada.cau.has(v.id)) mirada.cau.set(v.id, (await ED.api('GET', 'versio', null, `&versio=${encodeURIComponent(v.id)}`)).font);
    return mirada.cau.get(v.id);
  };
  function escalaMirada() {
    const m = mirada.marc;
    if (!m) return;
    const e = Math.min(1, (m.clientWidth || AMPLADA) / AMPLADA);
    m.style.setProperty('--escala', String(e));
    m.style.setProperty('--alt', `${(m.clientHeight || 800) / e}px`);
  }
  function enviaMirada() {
    if (!mirada.llest || !mirada.dades || !mirada.frame) return;
    mirada.frame.contentWindow.postMessage({ tipus: 'quadern:dades', dades: mirada.dades }, location.origin);
    mirada.marc.classList.remove('carregant');
  }
  const veina = (pas) => { const l = llista(); const i = l.findIndex((x) => mirada.v && x.id === mirada.v.id); return i < 0 ? null : l[i + pas] || null; };
  const passa = (pas) => { const v = veina(pas); if (v) mira(v); };
  function muntaMirada() {
    if (mirada.d) return;
    const d = (mirada.d = h('dialog.mirada', { 'aria-label': 'Vista ràpida de la versió publicada' }));
    document.body.append(d);
    d.addEventListener('close', () => {
      mirada.v = null; mirada.dades = null; mirada.frame = null; mirada.marc = null; mirada.dalt = null; mirada.llest = false; mirada.torn++;
      d.replaceChildren();
      if (mirada.origen && mirada.origen.isConnected) mirada.origen.focus();
    });
    d.addEventListener('click', (ev) => { if (ev.target === d) d.close(); }); // un clic al fons la tanca
    d.addEventListener('keydown', (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const control = ev.target.closest && ev.target.closest('button, summary, a');
      if (ev.key === ' ' && !control) { ev.preventDefault(); d.close(); }
      else if (ev.key === 'ArrowLeft') { ev.preventDefault(); passa(1); } // la llista va de la més nova a la més antiga
      else if (ev.key === 'ArrowRight') { ev.preventDefault(); passa(-1); }
    });
    window.addEventListener('message', (ev) => {
      if (ev.origin !== location.origin || !ev.data || !mirada.frame || ev.source !== mirada.frame.contentWindow) return;
      if (ev.data.tipus === 'quadern:llesta') { mirada.llest = true; enviaMirada(); }
      else if (ev.data.tipus === 'quadern:tecla') { if (ev.data.tecla === 'tanca') d.close(); else passa(ev.data.tecla === 'abans' ? 1 : -1); }
    });
  }
  async function mira(v) {
    muntaMirada();
    const d = mirada.d;
    if (!d.open) mirada.origen = document.activeElement;
    mirada.v = v;
    mirada.dades = null;
    const torn = ++mirada.torn;
    const l = llista();
    const i = l.findIndex((x) => x.id === v.id);
    const resum = v.resum || [];
    const cap = h('header.mirada-cap',
      h('div.mirada-titol', h('p.p-sobre', v.actual ? 'És la que veu el client' : 'Versió anterior'), h('h2', `Publicat el ${quan(v.quan)}`), h('p.mirada-quinzena', `Quinzena ${nomQ(v.quinzena)}`)),
      h('div.mirada-botons',
        l.length > 1 ? [boto('‹', () => passa(1), { disabled: !l[i + 1], title: 'Versió anterior (fletxa esquerra)', aria: 'Versió anterior', f: 'mirada-abans' }),
          h('span.mirada-compte', `${l.length - i} de ${l.length}`),
          boto('›', () => passa(-1), { disabled: !l[i - 1], title: 'Versió següent (fletxa dreta)', aria: 'Versió següent', f: 'mirada-despres' })] : null,
        v.actual ? null : boto('Torna a aquesta versió', () => { d.close(); recupera(v); }, { f: 'mirada-recupera' }),
        boto('Tanca', () => d.close(), { classe: 'principal', title: 'Esc o espai', f: 'mirada-tanca' })));
    const queHiHavia = resum.length ? detalls('mirada-resum', [`Què es va publicar aquell dia`, h('span.compte', N.quants(resum.length, 'canvi', 'canvis'))], h('ul.canvis', resum.map((t) => h('li', t))), { classe: 'mirada-resum' }) : null;
    if (!mirada.frame) {
      mirada.llest = false;
      mirada.frame = h('iframe', { title: 'La web tal com es va publicar', src: '../index.html?vista-previa&lectura' });
      mirada.marc = h('div.vista-marc.mirada-marc.carregant', mirada.frame, h('p.mirada-espera', 'Carregant la versió…'));
      mirada.dalt = h('div.mirada-dalt');
      new ResizeObserver(escalaMirada).observe(mirada.marc); // en obrir «Què es va publicar», la web té menys alçada
      d.replaceChildren(mirada.dalt, mirada.marc,
        h('p.mirada-peu', 'La web tal com es va publicar, amb activacions i comunicació desplegades. Esc o espai per tancar', l.length > 1 ? ' · fletxes per passar de versió.' : '.'));
    } else {
      mirada.marc.classList.add('carregant');
      $('.mirada-espera', mirada.marc).textContent = 'Carregant la versió…';
    }
    mirada.dalt.replaceChildren(...[cap, queHiHavia].filter(Boolean));
    if (!d.open) d.showModal();
    escalaMirada();
    const tanca = $('[data-f="mirada-tanca"]', d);
    if (tanca) tanca.focus();
    try {
      const font = await fontDe(v);
      if (torn !== mirada.torn) return; // mentrestant s'ha tancat o s'ha passat a una altra versió
      // el nom de la quinzena, amb el calendari d'aquella versió (si després s'han canviat les dates, el d'ara no val)
      const q0 = ((font.comu || {}).quinzenes || []).find((x) => x.id === font.doc.quinzena);
      const elQ = $('.mirada-quinzena', mirada.dalt);
      if (elQ && q0 && N.esData(q0.inici) && N.esData(q0.fi)) elQ.textContent = `Quinzena ${N.nomQuinzena(q0)}`;
      let dades = N.publicable(font.comu, font.doc);
      // fotografies que encara no han arribat a la web (acabada de publicar): les ensenya el navegador
      if (ED.media && ED.media.size) dades = JSON.parse(JSON.stringify(dades), (k, x) => (typeof x === 'string' && ED.media.has(x) ? ED.media.get(x) : x));
      mirada.dades = dades;
      enviaMirada();
    } catch (e) {
      if (torn !== mirada.torn) return;
      $('.mirada-espera', mirada.marc).textContent = `No s’ha pogut obrir aquesta versió: ${e.message}`;
    }
  }

  /* ---------- la pantalla ---------- */
  /** Com està la web del client respecte de l'esborrany, a dalt de tot. */
  function ara() {
    const pub = ED.publicat;
    const cfg = ED.config || {};
    const web = pub ? h('a', { href: cfg.web || '../index.html', target: '_blank', rel: 'noopener' }, 'Obre la web del client') : null;
    const fet = ED.sel.acabaDePublicar;
    const canvis0 = ED.hiHaCanvis();
    const estat = !pub ? 'mai' : canvis0 ? 'pendent' : fet ? 'fet' : 'net';
    const veu = pub ? `El client veu la quinzena ${nomQ(pub.font.doc.quinzena)}, publicada el ${quan(pub.quan)}.` : '';
    const n = canvis0 && pub ? ED.canvisWeb().length : 0;
    return h('section.bloc.pub-ara', { dataset: { estat, f: 'pub-ara' } },
      h('p.p-sobre', 'Ara mateix'),
      estat === 'mai' ? [h('p.estat-gran', 'Encara no s’ha publicat res'), h('p.ajuda', 'El client no veu cap web fins que no publiquis. Segueix els tres passos de sota.')]
        : estat === 'pendent' ? [h('p.estat-gran', n ? `Tens ${N.quants(n, 'canvi', 'canvis')} que el client encara no veu` : 'Tens canvis que el client encara no veu'), h('p.ajuda', veu, ' ', web), h('p.ajuda', 'Per ensenyar-los, segueix els tres passos de sota.')]
          : estat === 'fet' ? [h('p.estat-gran', 'Publicat'), h('p.ajuda', cfg.web ? 'La web del client s’actualitza sola en un parell de minuts. ' : 'La web del client ja ensenya aquesta versió. ', web),
            fet.falten.length ? h('p.falta', `Atenció: no s’han trobat aquests fitxers en preparar la web: ${fet.falten.join(', ')}.`) : null,
            h('p', enllac('Mira el que has publicat', () => { const v = llista().find((x) => x.actual); if (v) mira(v); }))]
            : [h('p.estat-gran', 'Tot publicat: no hi ha res per publicar'), h('p.ajuda', veu, ' ', web), h('p.ajuda', 'Quan canviïs alguna cosa a «Aquesta quinzena», aquí tindràs els passos per publicar-la.')]);
  }

  /** El camí per publicar: tres passos, sempre en el mateix ordre. Només surt si hi ha alguna cosa per publicar. */
  function passos() {
    if (!ED.hiHaCanvis()) return null;
    const r = ED.revisio();
    const b = r.filter((x) => x.nivell === 'bloqueja').length;
    const a = r.filter((x) => x.nivell === 'avisa').length;
    const pas = (n, estat, titol, nota, cos, f) => h('li.ppas', { dataset: { estat, f } }, h('span.ppas-n', { 'aria-hidden': 'true' }, estat === 'ok' ? '✓' : estat === 'falta' ? '!' : String(n)),
      h('div.ppas-cos', h('h2', h('span.ppas-ordre', `Pas ${n} de 3 · `), titol), nota ? h('p.ajuda', nota) : null, cos));
    return h('ol.passos-pub',
      pas(1, b ? 'falta' : 'ok', 'Revisa que no falti res',
        b ? `${b === 1 ? 'Hi ha un punt que impedeix' : `Hi ha ${b} punts que impedeixen`} publicar. Clica’l i l’editor et porta on es resol.` : a ? 'Res no impedeix publicar. Els avisos convé mirar-los.' : null,
        revisio(), 'revisio'),
      pas(2, 'mira', 'Mira què canviarà a la web', 'És el que el client veurà de nou. La vista prèvia ensenya la web tal com quedarà.', canvis(), 'canvis'),
      pas(3, b ? 'espera' : 'ara', 'Publica', null, [
        boto(`Publica la quinzena ${nomQ(ED.doc.quinzena)}`, publica, { classe: 'principal gran', disabled: !!b, f: 'publica' }),
        h('p.ajuda', b ? 'El botó s’activa quan el pas 1 no tingui res en vermell.' : 'Et demanarà una confirmació. En publicar, la web del client canvia i la versió d’ara es guarda a «Versions publicades»: sempre hi pots tornar.'),
        ED.publicat ? h('p', enllac('Descarta els canvis i torna al que hi ha publicat', descarta, { classe: 'descarta' })) : null], 'pas-publica'));
  }

  P.publicar = function (arrel) {
    const pub = ED.publicat;
    arrel.append(
      h('header.p-cap', h('h1', 'Publicar'),
        h('p.p-nota', 'Desar no és publicar. L’esborrany es desa sol mentre treballes; el client només veu els canvis quan prems «Publica».')),
      viu(ara), viu(passos));

    // sense web a internet (servidor local): on queda la web i com es puja
    const cfg = ED.config || {};
    if (!cfg.web) arrel.append(h('section.bloc', h('h2', 'On és la web'),
      h('p.ajuda', 'En publicar, la web queda preparada en aquesta carpeta, a punt per pujar al servidor:'), h('p.cami', cfg.sortida || ''),
      cfg.puja
        ? [boto(ED.sel.pujant ? 'Pujant…' : 'Puja-la al núvol', puja, { disabled: !pub || ED.sel.pujant, f: 'puja' }),
          ED.sel.pujada ? h('pre.sortida', { class: ED.sel.pujada.ok ? '' : 'falta' }, ED.sel.pujada.text) : null]
        : h('p.ajuda', 'Encara no hi ha cap servidor configurat. Quan n’hi hagi, aquí hi haurà el botó «Puja-la al núvol» i publicar-la serà un clic més.')));

    // versions publicades: plegades; cada fila obre la vista ràpida d'aquella versió
    const vs = llista();
    const fila = (v) => h('li', { class: v.actual ? 'actual' : '', tabindex: '0', role: 'button', 'aria-label': `Mira la versió publicada el ${quan(v.quan)}`, dataset: { f: `v-${v.id}` },
      onclick: (ev) => { if (!ev.target.closest('button')) mira(v); },
      onkeydown: (ev) => { if ((ev.key === ' ' || ev.key === 'Enter') && ev.target === ev.currentTarget) { ev.preventDefault(); mira(v); } } },
      h('div.versio-cap', h('b', quan(v.quan)), h('span', `Quinzena ${nomQ(v.quinzena)}${(v.resum || []).length ? ` · ${N.quants(v.resum.length, 'canvi', 'canvis')}` : ''}`),
        v.actual ? h('i', 'És la que veu el client') : null,
        boto('Mira-la', () => mira(v), { f: `mira-${v.id}` }),
        v.actual ? null : boto('Torna a aquesta versió', () => recupera(v), { f: `recupera-${v.id}` })));
    arrel.append(detalls('versions', ['Versions publicades', h('span.compte', vs.length ? N.quants(vs.length, 'versió', 'versions') : 'cap')],
      vs.length ? [h('p.ajuda', 'Clica una versió per veure la web tal com es va publicar (o tria-la amb el tabulador i prem espai).'), h('ol.versions', vs.map(fila))]
        : h('p.buit', 'Encara no hi ha cap versió.'), { classe: 'bloc' }));
  };
})();
