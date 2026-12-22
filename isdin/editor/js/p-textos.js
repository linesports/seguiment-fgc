/* «Configuració»: el que es deixa preparat a l'inici de temporada i no cal tocar cada quinzena.
   El calendari, la marca, els textos fixos de la web i les llistes (tipus d'acció, xifres de portada,
   formats de suport i llocs). Cada bloc és plegat: la pantalla és un índex de cinc línies. */
(function () {
  const U = window.U;
  const { N, h, uid, camp, entrada, tria, casella, boto, enllac, mou, viu, detalls, avisa } = U;
  const ED = window.ED;
  const P = (window.PANTALLES = window.PANTALLES || {});

  /* ---------- la marca ---------- */
  function logo(clau, etiqueta, fons) {
    const L = (ED.doc.marca.logo = ED.doc.marca.logo || {});
    const fitxer = h('input', { type: 'file', accept: 'image/png,image/webp,image/svg+xml,image/jpeg', hidden: true });
    fitxer.addEventListener('change', async () => {
      const f = fitxer.files[0];
      if (!f) return;
      ED.processant++;
      try {
        const r = await U.pujaImatge(f, 800);
        L[clau] = r.src;
        if (clau === 'sobreFosc' || !L.amplada) { L.amplada = r.amplada; L.alcada = r.alcada; }
        ED.canvi();
      } catch (e) { avisa(`No s’ha pogut posar el logotip: ${e.message}`, true); }
      ED.processant--;
      ED.pinta();
    });
    return h('div.logo', h('p.logo-nom', etiqueta),
      h('div.logo-mostra', { class: fons }, L[clau] ? h('img', { src: `../${L[clau]}`, alt: `Logotip ${etiqueta.toLowerCase()}` }) : h('span', 'Sense logotip: la web escriu el nom')),
      h('div.logo-botons', boto(L[clau] ? 'Canvia’l' : 'Tria un fitxer', () => fitxer.click()), L[clau] ? boto('Treu', () => { delete L[clau]; ED.canvi(); ED.pinta(); }, { classe: 'discret' }) : null, fitxer));
  }
  function color(clau, etiqueta) {
    const C = (ED.doc.marca.colors = ED.doc.marca.colors || {});
    const el = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(C[clau] || '') ? C[clau] : '#888888' });
    el.addEventListener('input', () => { C[clau] = el.value; ED.canvi(); });
    return camp(etiqueta, el, { classe: 'color' });
  }
  /* El fons dels apartats de marca (capçalera, portada i «Suports»). En triar-lo, el text es posa blanc o fosc
     segons quin dels dos s'hi llegeix millor: un taronja o un groc amb lletra blanca no es llegirien. */
  function fonsMarca() {
    const C = (ED.doc.marca.colors = ED.doc.marca.colors || {});
    const ara = ((C.tema || {}).torrat || {}).bg;
    const rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
    const hex = (v) => `#${v.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;
    const llum = (x) => rgb(x).map((n) => n / 255).map((n) => (n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)).reduce((t, n, i) => t + n * [0.2126, 0.7152, 0.0722][i], 0);
    const barreja = (x, cap, pes) => hex(rgb(x).map((n) => n + (cap - n) * pes));
    const el = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(ara || '') ? ara : '#191514', dataset: { f: 'color-fons' } });
    el.addEventListener('input', () => {
      const bg = el.value;
      const blanc = 1.05 / (llum(bg) + 0.05) >= 4.5; // contrast mínim per a text petit
      C.tema = C.tema || {};
      C.tema.torrat = blanc
        ? { bg, fg: '#ffffff', fg2: barreja(bg, 255, 0.86), fg3: barreja(bg, 255, 0.93), lin: 'rgba(255, 255, 255, .24)' }
        : { bg, fg: barreja(bg, 0, 0.89), fg2: barreja(bg, 0, 0.71), fg3: barreja(bg, 0, 0.82), lin: `rgba(${rgb(barreja(bg, 0, 0.89)).join(', ')}, .24)` };
      ED.canvi();
    });
    return camp('Fons de marca', el, { classe: 'color', ajuda: 'Capçalera, portada i «Suports». El text s’hi posa blanc o fosc sol, perquè es llegeixi.' });
  }
  function marca() {
    const { comu, doc } = ED;
    const m = doc.marca;
    m.contacte = m.contacte || { nom: '', rol: '' };
    const est = (k) => h('label.casella', h('input', {
      type: 'checkbox', checked: m.estacions.includes(k), dataset: { f: `marca-est-${k}` },
      onchange: (ev) => {
        const s = new Set(m.estacions);
        if (ev.target.checked) s.add(k); else s.delete(k);
        if (!s.size) { ev.target.checked = true; return avisa('La marca ha de tenir almenys una estació.', true); }
        m.estacions = comu.ordre.filter((x) => s.has(x));
        ED.canvi();
      },
    }), h('span', comu.estacions[k].nom));
    return [
      h('div.parell',
        camp('Nom de la marca', entrada(m, 'nom', { f: 'marca-nom' }), { ajuda: 'Surt als textos on hi ha {marca}.' }),
        h('div')),
      h('div.parell',
        camp('Contacte · nom', entrada(m.contacte, 'nom', { f: 'contacte-nom' })),
        camp('Contacte · càrrec', entrada(m.contacte, 'rol'))),
      h('div.parell',
        camp('Contacte · correu (opcional)', entrada(m.contacte, 'correu', { f: 'contacte-correu', placeholder: 'nom@empresa.com' }), { ajuda: 'Amb correu, el nom del peu de la web l’obre en un clic.' }),
        h('div')),
      h('h3', 'Estacions on és la marca'),
      // una estació que només és d'algunes marques (comu.estacions[k].marques) no s'ofereix a les altres
      h('div.opcions', comu.ordre.filter((k) => { const ms = comu.estacions[k].marques; return !Array.isArray(ms) || ms.includes(m.id) || m.estacions.includes(k); }).map(est)),
      h('p.ajuda', 'La web només ensenya aquestes estacions. Amb una de sola, el selector d’estació desapareix.'),
      detalls('marca-imatge', 'Logotip i colors de la marca',
        [h('p.ajuda', 'Es posen un cop, en donar d’alta la marca. El logotip es veu a la capçalera, al costat del de LINE.'),
          h('div.parell', logo('sobreFosc', 'Sobre fons fosc', 'fosc'), logo('sobreClar', 'Sobre fons clar', 'clar')),
          h('div.parell.quatre', color('fosc', 'Color sobre fosc'), color('foscText', 'Text sobre fosc'), color('clar', 'Color sobre clar'), color('clarText', 'Text sobre clar')),
          fonsMarca()]),
      h('h3', 'Dades de mostra'),
      casella(comu, 'mostra', 'Aquestes dades són de mostra, no les reals', { f: 'mostra' }),
      h('p.ajuda', 'Mentre estigui marcat, la web porta l’etiqueta «Dades de mostra». Desmarca-ho quan hi hagi les dades reals.'),
    ];
  }

  /* ---------- textos fixos ---------- */
  function text(x) {
    const T = (ED.doc.textos = ED.doc.textos || {});
    const el = x.llarg ? h('textarea', { rows: 3 }) : h('input', { type: 'text' });
    el.value = N.net(T[x.clau]) ? T[x.clau] : x.base;
    el.dataset.f = `text-${x.clau}`;
    const vars = (x.base.match(/\{\w+\}/g) || []).filter((v, i, l) => l.indexOf(v) === i);
    const torna = enllac('Torna al text original', () => { delete T[x.clau]; el.value = x.base; estat(); ED.canvi(); });
    const nota = h('span.ajuda');
    const estat = () => {
      const canviat = N.net(T[x.clau]) && T[x.clau] !== x.base;
      torna.hidden = !canviat;
      const falten = vars.filter((v) => !el.value.includes(v));
      nota.textContent = vars.length ? `La web hi posa ${vars.join(', ')}.${falten.length ? ` Ara hi falta ${falten.join(', ')}.` : ''}` : '';
      nota.classList.toggle('falta', falten.length > 0);
    };
    el.addEventListener('input', () => {
      if (!N.net(el.value) || el.value === x.base) delete T[x.clau]; else T[x.clau] = el.value;
      estat();
      ED.canvi();
    });
    el.addEventListener('blur', () => { if (!N.net(el.value)) { el.value = x.base; estat(); } });
    estat();
    el.id = U.idUnic('text');
    return h('div.camp', h('label', { for: el.id }, x.nom), el, h('span.camp-peu', nota, torna));
  }
  /** Textos dels punts de venda: es van treure de la web el 21/12/2026 i ja no s'editen. */
  const AMAGATS = /^on\.punt/;
  function textos() {
    const grups = [];
    for (const x of N.TEXTOS) { if (AMAGATS.test(x.clau)) continue; let g = grups.find((y) => y.nom === x.grup); if (!g) grups.push((g = { nom: x.grup, l: [] })); g.l.push(x); }
    return grups.map((g) => {
      const n = g.l.filter((x) => N.net((ED.doc.textos || {})[x.clau])).length;
      return detalls(`textos-${g.nom}`, [h('span', g.nom), h('span.compte', n ? `${N.quants(n, 'text canviat', 'textos canviats')}` : '')], g.l.map(text), { classe: 'grup' });
    });
  }

  /* ---------- llistes ---------- */
  /* Per què no es pot treure un tipus ('' si es pot). Les files del report de final de temporada
     (doc.pautes) no s'editen aquí, però continuen a les dades i fan servir els tipus. */
  const usatTipus = (id) => (ED.doc.accions.some((a) => a.tipus === id) ? 'Hi ha accions d’aquest tipus'
    : (ED.doc.pautes || []).some((p) => p.tipus === id) ? 'El fa servir el report de final de temporada' : '');
  const ordre = (llista, i) => [
    boto('↑', () => { if (mou(llista, i, -1)) { ED.canvi(); ED.pinta(); } }, { disabled: i === 0, aria: 'Puja' }),
    boto('↓', () => { if (mou(llista, i, 1)) { ED.canvi(); ED.pinta(); } }, { disabled: i === llista.length - 1, aria: 'Baixa' }),
  ];
  const treu = (llista, i, o = {}) => boto('Treu', () => { llista.splice(i, 1); ED.canvi(); ED.pinta(); }, { classe: 'discret', disabled: o.disabled, title: o.title });
  const opcionsTipus = () => ED.doc.tipus.map((t) => [t.id, N.net(t.nom) || 'Sense nom']);

  function tipus() {
    const { doc } = ED;
    return [
      h('p.ajuda', 'Cada acció és d’un tipus. El tipus diu com s’anomena i què compta la seva xifra.'),
      h('ul.llista-camps', doc.tipus.map((t, i) => h('li',
        camp('Nom', entrada(t, 'nom', { placeholder: 'A peu de pista', f: `tipus-nom-${t.id}` })),
        camp('Què compta la xifra', entrada(t, 'etiqueta', { placeholder: 'Mostres servides' })),
        camp('Unitat, en minúscules', entrada(t, 'unitat', { placeholder: 'mostres' })),
        h('div.llista-botons', treu(doc.tipus, i, { disabled: !!usatTipus(t.id), title: usatTipus(t.id) }))))),
      boto('Afegeix un tipus d’acció', () => { doc.tipus.push({ id: uid('tipus'), nom: '', etiqueta: '', unitat: '' }); ED.canvi(); ED.pinta(); }, { f: 'nou-tipus' }),
    ];
  }
  function fets() {
    const { doc } = ED;
    return [
      h('p.ajuda', 'A la portada surten, per aquest ordre, les tres primeres que tinguin xifra aquella quinzena.'),
      h('ul.llista-camps', doc.fets.map((f, i) => h('li',
        camp('Tipus d’acció', tria(f, 'tipus', opcionsTipus())),
        camp('Text de la xifra', entrada(f, 'text', { placeholder: 'mostres servides a peu de pista' }), { classe: 'ample' }),
        h('div.llista-botons', ordre(doc.fets, i), treu(doc.fets, i))))),
      boto('Afegeix una xifra', () => { doc.fets.push({ tipus: (doc.tipus[0] || {}).id || '', text: '' }); ED.canvi(); ED.pinta(); }),
    ];
  }
  function formats() {
    const { doc } = ED;
    const nom = (f) => {
      const el = h('input', { type: 'text', value: f.nom || '', placeholder: 'Pancarta' });
      el.addEventListener('input', () => { // els suports desen el nom del format: es canvia a tots
        const vell = f.nom;
        f.nom = el.value;
        for (const s of doc.suports) if (s.format === vell) s.format = el.value;
        ED.canvi();
      });
      return el;
    };
    const usat = (f) => doc.suports.some((s) => s.format === f.nom);
    return [
      h('p.ajuda', 'Els formats que es poden triar en afegir un suport. El plural és el que la web escriu quan n’hi ha més d’un.'),
      h('ul.llista-camps', doc.formats.map((f, i) => h('li',
        camp('Nom, en singular', nom(f)), camp('Plural, en minúscules', entrada(f, 'plural', { placeholder: 'pancartes' })),
        h('div.llista-botons', treu(doc.formats, i, { disabled: usat(f), title: usat(f) ? 'Hi ha suports d’aquest format' : '' }))))),
      boto('Afegeix un format', () => { doc.formats.push({ nom: '', plural: '' }); ED.canvi(); ED.pinta(); }),
    ];
  }
  function llocs() {
    const { doc } = ED;
    const usat = (l) => doc.accions.some((a) => a.lloc === l.id);
    return [
      h('p.ajuda', 'Llocs que no són cap estació, per a les accions que es fan fora.'),
      doc.llocs.length ? h('ul.llista-camps', doc.llocs.map((l, i) => h('li',
        camp('Nom del lloc', entrada(l, 'nom'), { classe: 'ample' }),
        h('div.llista-botons', treu(doc.llocs, i, { disabled: usat(l), title: usat(l) ? 'Hi ha accions en aquest lloc' : '' }))))) : h('p.buit', 'Cap lloc.'),
      boto('Afegeix un lloc', () => { doc.llocs.push({ id: uid('lloc'), nom: '' }); ED.canvi(); ED.pinta(); }),
    ];
  }

  P.textos = function (arrel) {
    const { comu, doc } = ED;
    const Q = comu.quinzenes;
    const c = doc.marca.contacte || {};
    const canviats = Object.keys(doc.textos || {}).filter((k) => N.net(doc.textos[k]) && !AMAGATS.test(k)).length;
    const bloc = (id, titol, resum, fills) => detalls(id, [h('span', titol), h('span.compte', resum)], fills, { classe: 'bloc' });
    arrel.append(
      h('header.p-cap', h('h1', 'Configuració'),
        h('p.p-nota', 'El que es deixa preparat a l’inici de temporada. Cada quinzena no cal entrar-hi: obre només el que hagis de canviar.')),
      bloc('calendari', 'Calendari de la temporada', `${N.quants(Q.length, 'quinzena', 'quinzenes')}${N.esData(comu.temporada.inici) && N.esData(comu.temporada.fi) ? ` · ${N.curta(comu.temporada.inici)} – ${N.curta(comu.temporada.fi)}` : ''}`, ED.calendari()),
      bloc('marca', 'La marca', [N.net(c.nom) ? `contacte: ${N.net(c.nom)}` : 'sense contacte', N.quants(doc.marca.estacions.length, 'estació', 'estacions')].join(' · '), marca()),
      bloc('textos-web', 'Textos de la web', canviats ? N.quants(canviats, 'text canviat', 'textos canviats') : 'els originals',
        [h('p.ajuda', 'Títols dels apartats, missatges quan no hi ha res a ensenyar i peu de pàgina. Si en buides un, torna el text original.'), textos()]),
      bloc('tipus', 'Tipus d’acció i xifres', N.quants(doc.tipus.length, 'tipus', 'tipus'),
        [viu(() => U.avisos(ED.revisio().filter((x) => x.ves && x.ves.p === 'textos' && x.ves.bloc === 'tipus'))),
          detalls('ll-tipus', `Tipus d’acció (${doc.tipus.length})`, tipus(), { classe: 'grup' }),
          detalls('ll-fets', `Xifres de la portada (${doc.fets.length})`, fets(), { classe: 'grup' })]),
      bloc('formats', 'Formats de suport i llocs', `${N.quants(doc.formats.length, 'format', 'formats')} · ${N.quants(doc.llocs.length, 'lloc', 'llocs')}`,
        [detalls('ll-formats', `Formats de suport (${doc.formats.length})`, formats(), { classe: 'grup' }),
          detalls('ll-llocs', `Llocs fora d’estació (${doc.llocs.length})`, llocs(), { classe: 'grup' })]));
  };
})();
