/* «01 · Aquesta quinzena»: tot el que el PM fa cada quinzena, en una sola pantalla i en el mateix ordre
   que la web: la portada (titular i fotografia, opcionals), les accions (estació per estació) i, si FGC
   les passa, les visites. Cada bloc diu a quin tros de la web surt. Després, «Publicar». */
(function () {
  const U = window.U;
  const { N, h, camp, entrada, area, numero, boto, enllac, viu, detalls, surt, avisa } = U;
  const ED = window.ED;
  const P = (window.PANTALLES = window.PANTALLES || {});

  const nomQ = (q) => (N.esData(q.inici) && N.esData(q.fi) ? N.nomQuinzena(q) : 'sense dates');
  /** Titular i entradeta d'una quinzena (es creen buits la primera vegada). */
  const veuDe = (id) => { const Qz = (ED.doc.quinzenes = ED.doc.quinzenes || {}); return (Qz[id] = Qz[id] || { titular: '', text: '' }); };
  ED.veuDe = veuDe;
  /** Els textos de la web, per dir cada apartat amb el nom que hi té. */
  const deLaWeb = () => N.textos({ marca: ED.doc.marca, textos: ED.doc.textos });
  /** Etiqueta «A la web»: diu a quin tros de la web surt el bloc i, en clicar-la, l'ensenya a la vista prèvia. */
  const aLaWeb = (on, n, apartat, tros) => h('button.a-la-web', { type: 'button', title: 'Ensenya-ho a la vista prèvia', onclick: () => ED.vista.ves(on) },
    h('b', 'A la web'), h('span', h('i', n), ` ${apartat}`, tros ? [' › ', tros] : null), h('u', 'Mostra-ho'));

  function obre(id) {
    ED.doc.quinzena = id;
    veuDe(id);
    ED.canvi();
    ED.pinta({ amunt: true });
    ED.vista.ves({ seccio: 'novetats' });
    avisa(`Ara prepares la quinzena ${nomQ(ED.q())}. El client no la veurà fins que publiquis.`);
  }

  /* ---------- accions ---------- */
  /** Les accions d'una quinzena. Les que encara no tenen data són de la que es prepara: s'acaben de crear. */
  const deQuinzena = (i, M) => ED.doc.accions
    .filter((a) => (N.esData(a.data) ? ED.qDe(a.data) === i : i === M))
    .sort((a, b) => (a.data || '').localeCompare(b.data || ''));

  function accions(M) {
    const l = deQuinzena(M, M);
    const compte = () => {
      const x = deQuinzena(M, M);
      const de = (tipus) => x.reduce((n, a) => n + (a.mitjans || []).filter((f) => f.tipus === tipus && f.publica !== false).length, 0);
      const fotos = de('imatge');
      const videos = de('video');
      if (!x.length) return '';
      return [N.quants(x.length, 'acció', 'accions'), fotos ? N.quants(fotos, 'fotografia', 'fotografies') : 'cap fotografia', videos ? N.quants(videos, 'vídeo', 'vídeos') : null].filter(Boolean).join(' · ');
    };
    // Un bloc per estació, com a la web: l'acció s'afegeix dins del bloc de l'estació on s'ha fet.
    const te = deLaWeb();
    return h('section.accions-q',
      h('div.bloc-cap', { dataset: { f: 'accions' } }, h('h2', te('nov.llista')), viu(compte, 'p.compte')),
      aLaWeb({ part: 'llista' }, '01', te('nov.titol'), `«${te('nov.llista')}», un bloc per estació`),
      h('p.ajuda', 'Cada estació té el seu bloc, amb el mateix nom i en el mateix ordre que a la web. Afegeix l’acció al bloc de l’estació on s’ha fet i clica-la per canviar-ne el text, la data o les fotografies. La xifra es pot corregir aquí mateix.'),
      ED.acc.perEstacio(l));
  }

  /** Accions que la web quinzenal no ensenya: les de quinzenes anteriors i les que tenen data posterior. */
  function altres(M) {
    const Q = ED.comu.quinzenes;
    const blocs = [];
    let n = 0;
    const futures = ED.doc.accions.filter((a) => N.esData(a.data) && ED.qDe(a.data) > M).sort((a, b) => a.data.localeCompare(b.data));
    if (futures.length) {
      n += futures.length;
      blocs.push(h('h3', 'Més endavant'), h('p.ajuda', `Tenen data posterior al ${N.curta(Q[M].fi)}: sortiran quan es publiqui la seva quinzena.`), ED.acc.llista(futures));
    }
    for (let i = M - 1; i >= 0; i--) {
      const l = deQuinzena(i, M);
      if (!l.length) continue;
      n += l.length;
      blocs.push(detalls(`g-${Q[i].id}`, [h('span', `Quinzena ${i + 1} · ${nomQ(Q[i])}`), h('span.compte', N.quants(l.length, 'acció', 'accions'))], ED.acc.llista(l), { classe: 'grup' }));
    }
    if (!n) return null;
    return detalls('altres', [h('span', 'Accions d’altres quinzenes'), h('span.compte', String(n))],
      [h('p.ajuda', 'La web quinzenal no les ensenya. Es guarden per al report de final de temporada i es poden corregir quan calgui.'), blocs], { classe: 'bloc' });
  }

  /* ---------- portada ---------- */
  /* Enquadrament: el punt de la fotografia que ha de quedar a la vista quan la portada la retalla. */
  function enquadra(veu, p) {
    const pos = () => (veu.portada && veu.portada.src === p.foto.src && veu.portada.accio === p.accio.id ? veu.portada : { x: 50, y: 50 });
    const img = h('img', { src: `../${p.foto.src}`, alt: p.foto.alt || '', draggable: 'false' });
    const punt = h('span.enquadra-punt', { 'aria-hidden': 'true' });
    const marc = h('div.enquadra', img, punt);
    const rx = h('input', { type: 'range', min: 0, max: 100, step: 1, dataset: { f: 'portada-x' } });
    const ry = h('input', { type: 'range', min: 0, max: 100, step: 1, dataset: { f: 'portada-y' } });
    const posa = () => { const { x, y } = pos(); punt.style.left = `${x}%`; punt.style.top = `${y}%`; rx.value = x; ry.value = y; };
    const fixa = (x, y) => {
      const c = (v) => Math.max(0, Math.min(100, Math.round(v)));
      veu.portada = { accio: p.accio.id, src: p.foto.src, x: c(x), y: c(y) };
      posa();
      ED.canvi();
    };
    const ratoli = (ev) => { const r = img.getBoundingClientRect(); fixa(((ev.clientX - r.left) / r.width) * 100, ((ev.clientY - r.top) / r.height) * 100); };
    marc.addEventListener('pointerdown', (ev) => { ev.preventDefault(); marc.setPointerCapture(ev.pointerId); ratoli(ev); });
    marc.addEventListener('pointermove', (ev) => { if (marc.hasPointerCapture(ev.pointerId)) ratoli(ev); });
    rx.addEventListener('input', () => fixa(+rx.value, pos().y));
    ry.addEventListener('input', () => fixa(pos().x, +ry.value));
    posa();
    return h('div.enquadra-bloc', marc,
      h('div.enquadra-eixos',
        h('p.ajuda', 'Clica el punt de la fotografia que ha de quedar a la vista quan la portada la retalla. A la vista prèvia veus com queda.'),
        camp('Esquerra ↔ dreta', rx), camp('Dalt ↔ baix', ry)));
  }

  function fotografia(M, veu) {
    const m = ED.model();
    const fotos = m ? m.deQuinzena(M).flatMap((a) => a.mitjans.filter((x) => x.tipus === 'imatge').map((f) => ({ a, f }))) : [];
    if (!fotos.length) return h('p.ajuda', 'La quinzena encara no té fotografies: la portada sortirà només amb el text. Les fotografies s’afegeixen a cada acció.');
    const p = m.portada(M);
    const triada = (x) => p && p.accio.id === x.a.id && p.foto.src === x.f.src;
    return [
      h('p.ajuda', veu.portada && p && p.foto.src === veu.portada.src ? 'Has triat aquesta fotografia.' : 'Si no en tries cap, la web fa servir la primera fotografia de la quinzena.'),
      h('div.miniatures', fotos.map((x) => h('button.miniatura', {
        type: 'button', 'aria-pressed': triada(x) ? 'true' : 'false', title: x.a.titol,
        onclick: () => { veu.portada = { accio: x.a.id, src: x.f.src, x: 50, y: 50 }; ED.canvi(); ED.pinta(); },
      }, h('img', { src: `../${x.f.src}`, alt: x.f.alt || 'Fotografia sense text alternatiu', loading: 'lazy' })))),
      p ? enquadra(veu, p) : null,
    ];
  }

  /** Les xifres de la portada: la web les suma soles; aquí es veu d'on surt cadascuna. */
  function xifres(M) {
    const m = ED.model();
    if (!m) return h('p.ajuda', 'Ara mateix no es poden calcular: mira la pantalla «Publicar».');
    const fets = m.fets(m.deQuinzena(M));
    if (!fets.length) return h('p.ajuda', 'Cap acció de la quinzena té xifra: la portada no n’ensenyarà cap.');
    return fets.map(([valor, text, l], i) => surt(`fet-${i}`, [h('b', N.fmt(valor)), ' ', text],
      l.map((a) => ({ text: `${a.quan} · ${a.titol}`, valor: N.fmt(a.valor), ves: { p: 'accions', id: a.id } })),
      'La web suma les xifres de les accions d’aquest tipus que cauen dins la quinzena. Per canviar-la, corregeix l’acció.'));
  }

  /** La portada és el primer bloc, com a la web. La fotografia i les xifres surten de les accions:
      van plegades perquè les accions, que són la feina de cada quinzena, quedin a la vista.
      Si la marca té entrada pròpia (js/hero.js), la imatge és sempre la de la marca: no hi ha
      fotografia per triar, i el titular i l'entradeta surten just a sota de l'entrada. */
  function portada(M, q, veu) {
    const te = deLaWeb();
    const buit = te('nov.titularBuit', { quinzena: nomQ(q) });
    const m = ED.model();
    const hero = window.HERO ? window.HERO.de(ED.doc.marca.id) : null;
    if (hero && hero.tipus === 'portal') {
      const periode = nomQ(q).charAt(0).toUpperCase() + nomQ(q).slice(1);
      return h('section.bloc', { dataset: { f: 'portada' } },
        h('div.bloc-cap', h('h2', 'Portada')),
        aLaWeb({ part: 'portada' }, '01', te('nov.titol'), 'a dalt de tot: els logotips i, a sota, el període'),
        h('p.ajuda', `L’entrada és de ${ED.doc.marca.nom}: els dos logotips i la X, la mateixa cada quinzena i per a totes les estacions. A sota hi surt sempre el període (${periode}).`));
    }
    if (hero) {
      const resum = () => {
        const fets = m ? m.fets(m.deQuinzena(M)) : [];
        return fets.length ? fets.map(([valor, text]) => `${N.fmt(valor)} ${text}`).join(' · ') : 'cap acció té xifra';
      };
      return h('section.bloc', { dataset: { f: 'portada' } },
        h('div.bloc-cap', h('h2', 'Portada')),
        aLaWeb({ part: 'portada' }, '01', te('nov.titol'), 'a dalt de tot: l’entrada de marca i, a sota, el titular'),
        h('p.ajuda', `L’entrada és la imatge de ${ED.doc.marca.nom}: la mateixa cada quinzena i per a totes les estacions, amb les xifres de la quinzena al final. No es toca d’aquí ni porta fotografies de cap acció. El que és de la quinzena és el titular i l’entradeta, que surten just a sota. Tots dos són opcionals: sense titular, la web hi posa el període.`),
        camp('Titular (opcional)', entrada(veu, 'titular', { f: 'titular', max: 140, placeholder: buit }), { ajuda: 'Una frase amb el més destacat de la quinzena.' }),
        camp('Entradeta (opcional)', area(veu, 'text', { f: 'text', files: 2, placeholder: 'Una o dues línies que ho expliquin' })),
        detalls('portada-xifres', [h('span', 'Xifres de l’entrada'), viu(resum, 'span.compte')],
          [viu(() => xifres(M)), h('p.ajuda', 'Les xifres es calculen soles a partir de les accions. Quines surten i amb quin text es tria a «Textos».')], { classe: 'grup' }));
    }
    const p = m ? m.portada(M) : null;
    const quina = !p ? 'la quinzena encara no en té cap' : veu.portada && p.foto.src === veu.portada.src ? 'triada per tu' : 'la primera de la quinzena';
    const resumXifres = () => {
      const fets = m ? m.fets(m.deQuinzena(M)) : [];
      return fets.length ? fets.map(([valor, text]) => `${N.fmt(valor)} ${text}`).join(' · ') : 'cap acció té xifra';
    };
    return h('section.bloc', { dataset: { f: 'portada' } },
      h('div.bloc-cap', h('h2', 'Portada')),
      aLaWeb({ part: 'portada' }, '01', te('nov.titol'), 'a dalt de tot: titular, fotografia i xifres'),
      h('p.ajuda', 'El primer que veu el client. Tot és opcional: sense titular, la web hi posa el període; sense fotografia, surt només el text.'),
      camp('Titular (opcional)', entrada(veu, 'titular', { f: 'titular', max: 140, placeholder: buit }), { ajuda: 'Una frase amb el més destacat de la quinzena.' }),
      camp('Entradeta (opcional)', area(veu, 'text', { f: 'text', files: 2, placeholder: 'Una o dues línies que ho expliquin' })),
      detalls('portada-foto', [p ? h('img.mini-portada', { src: `../${p.foto.src}`, alt: '' }) : null, h('span', 'Fotografia de portada'), h('span.compte', quina)],
        fotografia(M, veu), { classe: 'grup' }),
      detalls('portada-xifres', [h('span', 'Xifres de la portada'), viu(resumXifres, 'span.compte')],
        [viu(() => xifres(M)), h('p.ajuda', 'Les xifres es calculen soles a partir de les accions. Quines surten i amb quin text es tria a «Textos».')], { classe: 'grup' }));
  }

  /* ---------- visites ---------- */
  function visites(q) {
    const { comu, doc } = ED;
    const est = comu.ordre.filter((k) => doc.marca.estacions.includes(k));
    const te = deLaWeb();
    return h('section.bloc', { dataset: { f: 'visites' } },
      h('div.bloc-cap', h('h2', 'Visites de la quinzena (opcional)')),
      aLaWeb({ seccio: 'estacions' }, '03', te('est.titol'), `columna «${te('est.colVisites')}»`),
      h('p.ajuda', 'Només si FGC les passa. Són dades de l’operador, comunes a totes les marques. Si es deixen en blanc, la web no ensenya la columna de visites.'),
      h('div.visites', est.map((k) => camp(comu.estacions[k].nom, numero(ED.cella(k, q.id, 'visites'), 'v', { f: `visites-${k}`, placeholder: '—' })))),
      h('p.ajuda', 'Dies oberts, km i pistes s’entren a ', enllac('«03 · Les estacions»', () => ED.ves({ p: 'estacions', q: q.id })), ', a «Manteniment».'));
  }

  /* ---------- període (marques amb entrada de marca i desplegables) ----------
     És el primer que es toca i ho governa tot: quines accions surten (per data), els dies del calendari
     de comunicació, el «de N» dels dies oberts, el dia de km i pistes, l'etiqueta de la portada i les
     visites (resta d'acumulats). Les dates són del calendari comú: valen per a les tres marques. */
  function periode(M, q) {
    const Q = ED.comu.quinzenes;
    const ant = Q[M - 1];
    const seg = Q[M + 1];
    const dia = (clau, etiqueta, f) => {
      const el = h('input', { type: 'date', value: q[clau] || '', dataset: { f } });
      el.addEventListener('change', () => {
        const abans = q[clau];
        const ara = el.value;
        if (!N.esData(ara)) { el.value = abans || ''; return avisa('Escriu una data completa.', true); }
        q[clau] = ara;
        const mou = [];
        // el període veí, si hi era enganxat, s'hi torna a enganxar: no queden dies sense assignar ni solapats
        if (clau === 'fi' && seg && N.esData(abans) && seg.inici === N.mesDia(abans, 1) && N.mesDia(ara, 1) <= seg.fi) { seg.inici = N.mesDia(ara, 1); mou.push(`el següent ara comença el ${N.curta(seg.inici)}`); }
        if (clau === 'inici' && ant && N.esData(abans) && ant.fi === N.mesDia(abans, -1) && N.mesDia(ara, -1) >= ant.inici) { ant.fi = N.mesDia(ara, -1); mou.push(`l’anterior ara acaba el ${N.curta(ant.fi)}`); }
        if (clau === 'fi' && N.esData(q.publicada) && q.publicada < ara) { q.publicada = N.mesDia(ara, 3); mou.push(`es publica el ${N.curta(q.publicada)}`); }
        ED.canvi();
        ED.pinta();
        avisa(`Període ${N.nomQuinzena(q)}${mou.length ? `: ${mou.join(' i ')}` : ''}.`.replace(/\.\.$/, '.'));
      });
      return camp(etiqueta, el);
    };
    /** El que surt a la web amb aquest període: es refà a cada canvi, i diu què en depèn. */
    const efectes = () => {
      if (!N.esData(q.inici) || !N.esData(q.fi)) return h('p.falta', 'El període no té les dues dates.');
      if (q.fi < q.inici) return h('p.falta', 'El període acaba abans de començar.');
      const dies = N.diesEntre(q.inici, q.fi) + 1;
      const l = deQuinzena(M, M).filter((a) => N.esData(a.data));
      const act = l.filter((a) => ED.acc.blocDe(a) === 'activacio');
      const com = l.filter((a) => ED.acc.blocDe(a) === 'comunicacio');
      const nH = com.reduce((n, a) => n + (a.mitjans || []).filter((m) => m.publica !== false).length, 0);
      const fora = com.flatMap((a) => (a.mitjans || []).filter((m) => m.publica !== false && N.esData(m.data) && (m.data < q.inici || m.data > q.fi))).length;
      return h('ul.efectes',
        h('li', h('b', `${dies} dies`), ` · a la portada, «${N.nomQuinzena(q).charAt(0).toUpperCase() + N.nomQuinzena(q).slice(1)}»`),
        h('li', h('b', N.quants(act.length, 'activació', 'activacions')), ' i ', h('b', N.quants(com.length, 'publicació', 'publicacions')), ' tenen data dins del període'),
        h('li', 'Calendari de comunicació: ', h('b', `${dies} dies`), `, amb ${N.quants(nH, 'història', 'històries')}`, fora ? h('span.falta', ` (${fora} amb data fora: no fan punt)`) : null),
        h('li', 'Dies oberts: com a màxim ', h('b', String(dies)), ' · km i pistes, ', h('b', `a dia ${N.curta(q.fi)}`)));
    };
    return h('section.bloc.periode', { dataset: { f: 'periode' } },
      h('div.bloc-cap', h('h2', 'Període')),
      aLaWeb({ part: 'periode' }, '01', 'Portada', 'sota els logotips, i totes les xifres de la quinzena'),
      h('p.ajuda', 'Primer de tot. No sempre són quinze dies: posa-hi el primer i l’últim dia de les dades. Totes les xifres de sota en depenen.'),
      h('div.parell.tres', dia('inici', 'Primer dia', 'periode-inici'), dia('fi', 'Últim dia', 'periode-fi'), dia('publicada', 'Es publica el', 'periode-pub')),
      viu(efectes),
      h('p.ajuda', `El període és el mateix per a les tres marques${ED.marques.length > 1 ? '' : ' (Nescafé, ISDIN i EBRO)'}: si el canvies aquí, canvia a totes. Si el període del costat hi era enganxat, s’hi mou amb ell.`));
  }

  /* ---------- els dos desplegables de la web: activacions i comunicació ---------- */
  function blocAcc(M, k, veu) {
    const te = deLaWeb();
    const com = k === 'comunicacio';
    const l = () => deQuinzena(M, M).filter((a) => ED.acc.blocDe(a) === k);
    // el mateix resum que la capçalera de la web: activacions i estacions, o històries
    const resum = () => {
      const x = l().filter((a) => N.esData(a.data));
      if (com) {
        const n = x.reduce((t, a) => t + (a.mitjans || []).filter((m) => m.publica !== false).length, 0);
        const dies = new Set(x.flatMap(ED.acc.diesDe)).size;
        return n ? `${N.quants(n, 'història', 'històries')} en ${N.quants(dies, 'dia', 'dies')}` : 'cap història: no surt';
      }
      const est = ED.comu.ordre.filter((e) => x.some((a) => (a.estacions || []).includes(e))).map((e) => ED.comu.estacions[e].nom);
      return x.length ? `${N.quants(x.length, 'activació', 'activacions')}${est.length ? ` · ${est.join(' · ')}` : ''}` : 'cap activació: no surt';
    };
    const visible = h('input', {
      type: 'checkbox', checked: !(Array.isArray(veu.amaga) && veu.amaga.includes(k)), dataset: { f: `apartat-${k}` },
      onchange: () => {
        const x = new Set(Array.isArray(veu.amaga) ? veu.amaga : []);
        if (visible.checked) x.delete(k); else x.add(k);
        if (x.size) veu.amaga = [...x]; else delete veu.amaga;
        ED.canvi();
      },
    });
    const tipus = ED.doc.tipus.find((t) => t.bloc === k) || ED.doc.tipus[0] || {};
    const files = l();
    return h('section.bloc.bloc-acc-ed', { dataset: { f: `bloc-${k}` } },
      h('div.bloc-cap', h('h2', te(com ? 'nov.comunicacio' : 'nov.activacions')), viu(resum, 'p.compte')),
      aLaWeb({ part: `bloc-${k}` }, '02', 'Continguts', `desplegable «${te(com ? 'nov.comunicacio' : 'nov.activacions')}»`),
      h('label.casella', visible, h('span', 'Surt a la web aquesta quinzena')),
      h('p.ajuda', com
        ? 'Cada publicació porta les seves captures: cada captura és una història, i el dia de cada una posa el punt al calendari. El nombre d’històries i el calendari es fan sols.'
        : 'Una fila per activació: data, estació, títol i fins a quatre xifres. Si n’hi ha una de sola, la web l’ensenya oberta. La llista d’estacions de dalt es fa sola.'),
      files.length ? h('ol.files', files.map((a) => ED.acc.filaBloc(a, k))) : h('p.ajuda.buit', com ? 'Cap publicació aquesta quinzena.' : 'Cap activació aquesta quinzena.'),
      h('div.p-botons', U.boto(com ? 'Afegeix una publicació' : 'Afegeix una activació', () => ED.acc.nova({ tipus: tipus.id || '' }), { classe: 'afegeix', f: `nova-${k}` })));
  }

  /* ---------- dades de les estacions del període ----------
     Visites: FGC dona l'acumulat de la temporada; les del període són l'acumulat d'ara menys el del tall
     anterior. Es pot escriure l'acumulat (i les visites es fan soles) o directament les visites.
     Dies oberts, km i pistes: a mà mentre no hi hagi captura automàtica. */
  function estacionsQ(M, q) {
    const { comu, doc } = ED;
    const est = comu.ordre.filter((k) => doc.marca.estacions.includes(k));
    const te = deLaWeb();
    const ant = comu.quinzenes[M - 1];
    const dies = N.esData(q.inici) && N.esData(q.fi) ? N.diesEntre(q.inici, q.fi) + 1 : 0;
    const fila = (k) => {
      const e = comu.estacions[k];
      // l'acumulat del tall anterior: el del període d'abans (el primer període compta des de zero)
      const accA = () => (ant ? ED.cella(k, ant.id, 'acumulat').v : 0);
      const visites = U.numero(ED.cella(k, q.id, 'visites'), 'v', { f: `visites-${k}`, placeholder: '—' });
      const nota = h('small.calcul');
      /** Visites = acumulat d'ara − acumulat d'abans. Només s'escriu si surt un número vàlid. */
      const calcula = (escriu = true) => {
        const a = ED.cella(k, q.id, 'acumulat').v;
        const b = accA();
        nota.className = 'calcul';
        if (!N.esNum(a)) { nota.textContent = ''; return; }
        if (!N.esNum(b)) { nota.textContent = 'falta l’acumulat d’abans'; nota.className = 'calcul falta'; return; }
        if (a - b < 0) { nota.textContent = 'és menor que el d’abans'; nota.className = 'calcul falta'; return; }
        nota.textContent = `${N.fmt(a)} − ${N.fmt(b)}`;
        if (escriu && ED.cella(k, q.id, 'visites').v !== a - b) { ED.cella(k, q.id, 'visites').v = a - b; visites.value = U.escriuNumero(a - b); }
      };
      const acumulat = U.numero(ED.cella(k, q.id, 'acumulat'), 'v', { f: `acumulat-${k}`, placeholder: '—', despres: () => calcula() });
      const anterior = ant ? U.numero(ED.cella(k, ant.id, 'acumulat'), 'v', { f: `acumulat-ant-${k}`, placeholder: '—', despres: () => calcula() }) : h('span.calcul', '0');
      for (const [el, nom] of [[anterior, `acumulat a ${ant ? N.curta(ant.fi) : 'l’inici'}`], [acumulat, `acumulat a ${N.curta(q.fi)}`], [visites, 'visites del període']]) if (el.setAttribute) el.setAttribute('aria-label', `${e.nom}, ${nom}`);
      calcula(false);
      const n = (c, nom, o) => { const el = U.numero(ED.cella(k, q.id, c), 'v', { f: `${c}-${k}`, placeholder: '—', ...o }); el.setAttribute('aria-label', `${e.nom}, ${nom}`); return el; };
      return h('tr', { dataset: { f: `est-q-${k}` } },
        h('th', { scope: 'row' }, e.nom),
        h('td', anterior),
        h('td', acumulat),
        h('td', visites, nota),
        h('td', n('diesOberts', 'dies oberts'), h('small', dies ? `de ${dies}` : '')),
        h('td', n('km', 'km oberts', { decimals: true }), h('small', e.domini ? `de ${N.dec(e.domini.km)}` : '')),
        h('td', n('pistes', 'pistes obertes'), h('small', e.domini ? `de ${e.domini.pistes}` : '')));
    };
    const a = (d) => (N.esData(d) ? N.curta(d) : '—');
    return h('section.bloc', { dataset: { f: 'estacions-q' } },
      h('div.bloc-cap', h('h2', te('est.titol'))),
      aLaWeb({ seccio: 'estacions' }, '03', te('est.titol'), 'la taula del període'),
      h('p.ajuda', `Dades d’FGC, comunes a les tres marques. Totes opcionals: una columna buida no surt a la web.`),
      h('div.taula-dades', h('table',
        h('thead', h('tr', h('th', 'Estació'), h('th', `Acumulat FGC a ${ant ? a(ant.fi) : 'l’inici'}`), h('th', `Acumulat FGC a ${a(q.fi)}`), h('th', 'Visites del període'), h('th', 'Dies oberts'), h('th', `Km a ${a(q.fi)}`), h('th', `Pistes a ${a(q.fi)}`))),
        h('tbody', est.map(fila)))),
      h('p.ajuda', `Visites: FGC dona l’acumulat de la temporada. Escriu el d’ara i les visites del període es fan soles, restant-hi el del tall anterior${ant ? ` (${a(ant.fi)}, que queda desat de l’última vegada)` : ''}. Si no tens acumulats, escriu les visites directament.`),
      h('p.ajuda', 'Dies oberts, km i pistes s’ompliran sols quan funcioni la captura diària de les webs de les estacions. Mentrestant, a mà.'));
  }

  /* ---------- què falta ---------- */
  function pendents() {
    const r = ED.revisio().filter((x) => x.nivell !== 'nota');
    const b = r.filter((x) => x.nivell === 'bloqueja').length;
    return [
      !r.length ? h('p.tot-be', 'Tot a punt: no falta res.') : null,
      r.length ? h('p.ajuda', b ? `${b === 1 ? 'Hi ha un punt que impedeix' : `Hi ha ${b} punts que impedeixen`} publicar.` : 'Res no impedeix publicar. Aquests avisos convé mirar-los.') : null,
      U.avisos(r, { ves: true }),
    ];
  }

  P.quinzena = function (arrel) {
    const { comu } = ED;
    const Q = comu.quinzenes;
    const M = Math.max(0, ED.idx(ED.doc.quinzena));
    const q = Q[M];
    const Mp = ED.Mpublicat();
    const veu = veuDe(q.id);
    const seguent = Q[M + 1];

    let estat;
    if (Mp < 0) estat = 'Encara no s’ha publicat cap versió de la web.';
    else if (Mp === M) estat = 'És la quinzena que ara veu el client: el que hi canviïs són correccions.';
    else if (Mp < M) estat = `És una quinzena nova: el client encara veu la quinzena ${nomQ(Q[Mp])}.`;
    else estat = `Atenció: el client ja veu una quinzena posterior (${nomQ(Q[Mp])}). Si publiques aquesta, la web tornarà enrere.`;

    const selector = h('select', { dataset: { f: 'tria-quinzena' }, onchange: () => obre(selector.value) },
      Q.map((x, i) => h('option', { value: x.id, selected: i === M }, `${i + 1} · ${nomQ(x)}${i === Mp ? ' · publicada' : ''}`)));

    const perBlocs = !!(window.HERO && (window.HERO.de(ED.doc.marca.id) || {}).blocs);
    const capcalera = h('header.p-cap',
        h('p.p-sobre', `Quinzena ${M + 1} de ${Q.length} · Temporada ${comu.temporada.nom || ''}`),
        h('h1', `Quinzena ${nomQ(q)}`),
        h('p.p-nota', estat, N.esData(q.publicada) ? ` Dia de publicació previst: ${N.llarga(q.publicada)}.` : ''),
        h('div.p-botons',
          Mp === M && seguent ? boto(`Obre la quinzena següent: ${nomQ(seguent)}`, () => obre(seguent.id), { classe: 'principal', f: 'obre-seguent' }) : null,
          Mp >= 0 && Mp !== M ? boto('Torna a la quinzena publicada', () => obre(Q[Mp].id)) : null,
          camp('Prepara una altra quinzena', selector, { classe: 'en-linia' })));
    const abans = h('section.bloc', { dataset: { f: 'pendents' } }, h('h2', 'Abans de publicar'), viu(pendents),
      h('div.p-botons', boto('Ves a «Publicar»', () => ED.ves({ p: 'publicar' }), { classe: 'principal', f: 'ves-publicar' })));
    // En l'ordre de la web: el període (portada), els dos desplegables (02 · Continguts) i les estacions (03).
    if (perBlocs) {
      arrel.append(capcalera, periode(M, q), blocAcc(M, 'activacio', veu), blocAcc(M, 'comunicacio', veu), estacionsQ(M, q), abans, altres(M));
      return;
    }
    arrel.append(capcalera, portada(M, q, veu), accions(M), visites(q), abans, altres(M));
  };
})();
