/* «Aquesta quinzena»: tot el que el PM fa cada quinzena, en una sola pantalla, en passos numerats i en el
   mateix ordre que la web: el període, les dades de les estacions, les activacions i la comunicació.
   L'últim pas porta a «Publicar». La vista prèvia acompanya el bloc que es té al davant. */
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
    const q = Q[M];
    return detalls('altres', [h('span', 'Accions amb data fora d’aquest període'), h('span.compte', String(n))],
      [h('p.ajuda', `La data no cau entre el ${N.curta(q.inici)} i el ${N.curta(q.fi)}: la web d’aquesta quinzena no les ensenya. Es guarden per al report de final de temporada. Si alguna hi hauria de sortir, obre-la i corregeix-ne la data.`), blocs], { classe: 'bloc' });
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
        h('p.ajuda', `L’entrada és de ${ED.doc.marca.nom}: els logotips i la X, la mateixa cada quinzena i per a totes les estacions. A sota hi surt sempre el període (${periode}).`));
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
          [viu(() => xifres(M)), h('p.ajuda', 'Les xifres es calculen soles a partir de les accions. Quines surten i amb quin text es tria a «Configuració».')], { classe: 'grup' }));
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
        [viu(() => xifres(M)), h('p.ajuda', 'Les xifres es calculen soles a partir de les accions. Quines surten i amb quin text es tria a «Configuració».')], { classe: 'grup' }));
  }

  /* ---------- capçalera de cada pas ---------- */
  const pas = (n, titol, compte) => h('div.bloc-cap', n ? h('span.pas', { 'aria-hidden': 'true' }, String(n)) : null, h('h2', titol), compte || null);
  const majuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  /* ---------- període ----------
     És el primer que es toca i ho governa tot: quines accions surten (per data), els dies del calendari
     de comunicació, el «de N» dels dies oberts i el dia de km i pistes. Les dates són del calendari comú:
     valen per a les tres marques. El dia de publicació no s'escriu: és el dia que es publica. */
  function periode(M, q, n) {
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
        ED.canvi();
        ED.pinta();
        avisa(`Període ${N.esData(q.inici) && N.esData(q.fi) ? N.nomQuinzena(q) : ''}${mou.length ? `: ${mou.join(' i ')}` : ''}.`);
      });
      return camp(etiqueta, el);
    };
    /** Què en surt, en una línia: es refà a cada canvi. */
    const efectes = () => {
      if (!N.esData(q.inici) || !N.esData(q.fi)) return h('p.falta', 'El període no té les dues dates.');
      if (q.fi < q.inici) return h('p.falta', 'El període acaba abans de començar.');
      const dies = N.diesEntre(q.inici, q.fi) + 1;
      const l = deQuinzena(M, M).filter((a) => N.esData(a.data));
      const act = l.filter((a) => ED.acc.blocDe(a) === 'activacio').length;
      const com = l.filter((a) => ED.acc.blocDe(a) === 'comunicacio').length;
      return h('p.resum-periode', h('b', `${dies} dies`), ` · a la web hi dirà «${majuscula(N.nomQuinzena(q))}» · hi cauen `,
        h('b', N.quants(act, 'activació', 'activacions')), ' i ', h('b', N.quants(com, 'publicació', 'publicacions')));
    };
    return h('section.bloc.periode', { dataset: { f: 'periode' } },
      pas(n, 'Període'),
      h('p.ajuda', 'El primer i l’últim dia de les dades d’aquesta quinzena. No cal que siguin quinze dies.'),
      h('div.parell', dia('inici', 'Primer dia', 'periode-inici'), dia('fi', 'Últim dia', 'periode-fi')),
      viu(efectes),
      h('p.ajuda', 'És el mateix per a les tres marques: si el canvies aquí, canvia a totes.'));
  }

  /* ---------- els dos desplegables de la web: activacions i comunicació ---------- */
  function blocAcc(M, k, veu, n) {
    const te = deLaWeb();
    const com = k === 'comunicacio';
    const l = () => deQuinzena(M, M).filter((a) => ED.acc.blocDe(a) === k);
    // el mateix resum que la capçalera de la web: activacions i estacions, o històries
    const resum = () => {
      const x = l().filter((a) => N.esData(a.data));
      if (com) {
        const nh = x.reduce((t, a) => t + (a.mitjans || []).filter((m) => m.publica !== false).length, 0);
        const dies = new Set(x.flatMap(ED.acc.diesDe)).size;
        return nh ? `${N.quants(nh, 'història', 'històries')} en ${N.quants(dies, 'dia', 'dies')}` : '';
      }
      const est = ED.comu.ordre.filter((e) => x.some((a) => (a.estacions || []).includes(e))).map((e) => ED.comu.estacions[e].nom);
      return x.length ? `${N.quants(x.length, 'activació', 'activacions')}${est.length ? ` · ${est.join(' · ')}` : ''}` : '';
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
      pas(n, te(com ? 'nov.comunicacio' : 'nov.activacions'), viu(resum, 'p.compte')),
      h('p.ajuda', com
        ? 'Una fila per publicació. Cada captura que hi puges és una història a la web, i el dia de la captura posa el punt al calendari. Una publicació sense captures no surt.'
        : 'Una fila per activació. Clica-la per canviar-ne el text, la data, les xifres o les fotografies.'),
      files.length ? h('ol.files', files.map((a) => ED.acc.filaBloc(a, k))) : h('p.buit', com ? 'Encara no hi ha cap publicació en aquesta quinzena.' : 'Encara no hi ha cap activació en aquesta quinzena.'),
      h('div.p-botons.entre',
        U.boto(com ? 'Afegeix una publicació' : 'Afegeix una activació', () => ED.acc.nova(com ? { tipus: tipus.id || '', totes: true, estacions: [] } : { tipus: tipus.id || '' }), { classe: 'afegeix', f: `nova-${k}` }),
        h('label.casella.discreta', visible, h('span', 'Surt a la web aquesta quinzena'))));
  }

  /* ---------- dades de les estacions ----------
     Visites: només l'acumulat de la temporada que dona FGC, fins a l'últim dia del període (és el que surt a
     la web). Dies oberts, km i pistes: a mà mentre l'editor no llegeixi la captura diària. */
  /* La captura diària de les estacions (la funció /estacions del lloc, la mateixa que llegeix la web). Es demana un
     sol cop; en local o en mode de demostració no hi és i no s'ensenya res. */
  let captura = null;
  const demanaCaptura = () => captura || (captura = fetch(new URL('../../estacions', location.href), { headers: { Accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.dies && typeof d.dies === 'object' ? d : null)).catch(() => null));

  function estacionsQ(M, q, n) {
    const { comu, doc } = ED;
    const Q = comu.quinzenes;
    const est = comu.ordre.filter((k) => doc.marca.estacions.includes(k));
    // una estació que no és d'FGC (captura: false) no surt al parte diari: tot el que en surt a la web s'escriu aquí
    const aMa = (k) => comu.estacions[k].captura === false;
    const ambParte = est.filter((k) => !aMa(k));
    const senseParte = est.filter(aMa);
    const te = deLaWeb();
    const dies = N.esData(q.inici) && N.esData(q.fi) ? N.diesEntre(q.inici, q.fi) + 1 : 0;
    const a = (d) => (N.esData(d) ? N.curta(d) : '—');
    const fila = (k) => {
      const e = comu.estacions[k];
      const abans = () => (M > 0 ? N.acumulatDe(e, Q, M - 1) : null);
      const nota = h('small.calcul');
      /** Sota la casella, l'acumulat del període anterior: la xifra nova no pot ser més petita. */
      const mira = () => {
        const x = ED.acumulat(k, M).v;
        const b = abans();
        nota.className = 'calcul';
        nota.textContent = '';
        if (!N.esNum(b)) return;
        if (N.esNum(x) && x < b) { nota.textContent = `menys que l’anterior (${N.fmt(b)})`; nota.className = 'calcul falta'; } else nota.textContent = `l’anterior: ${N.fmt(b)}`;
      };
      const acumulat = U.numero(ED.acumulat(k, M), 'v', { f: `acumulat-${k}`, placeholder: '—', despres: mira });
      acumulat.setAttribute('aria-label', `${e.nom}, visites acumulades a ${a(q.fi)}`);
      mira();
      const c = (camp0, nom, o) => { const el = U.numero(ED.cella(k, q.id, camp0), 'v', { f: `${camp0}-${k}`, placeholder: '—', ...o }); el.setAttribute('aria-label', `${e.nom}, ${nom} (${aMa(k) ? 'a mà: no té parte automàtic' : 'reserva, per si falla la captura'})`); return el; };
      // sota cada casella, el que la web ensenya ara mateix amb la captura diària
      const ara = { dies: h('small.calcul'), km: h('small.calcul'), pistes: h('small.calcul') };
      demanaCaptura().then((d) => {
        const r = d && !aMa(k) && N.resumViu(d, k, q);
        if (!r) return;
        ara.dies.textContent = r.de ? `ara a la web: ${r.dies} de ${r.de}` : '';
        ara.km.textContent = `ara a la web: ${r.km == null ? '—' : N.dec(r.km)}`;
        if (r.cremallera != null) ara.km.textContent = `ara a la web: ${r.km == null ? '' : `${N.dec(r.km)} · `}Cremallera ${r.cremallera ? 'obert' : 'tancat'}`;
        ara.pistes.textContent = `ara a la web: ${r.pistes == null ? '—' : r.pistes}`;
      });
      return h('tr', { dataset: { f: `est-q-${k}` } },
        h('th', { scope: 'row' }, e.nom, aMa(k) ? h('small', { dataset: { f: `a-ma-${k}` } }, 'tot a mà') : null),
        h('td', acumulat, nota),
        h('td', c('diesOberts', 'dies oberts'), h('small', dies ? `de ${dies}` : ''), ara.dies),
        h('td', c('km', 'km oberts', { decimals: true }), h('small', e.domini ? `de ${N.dec(e.domini.km)}` : ''), ara.km),
        h('td', c('pistes', 'pistes obertes'), h('small', e.domini ? `de ${e.domini.pistes}` : ''), ara.pistes));
    };
    /* Què ha arribat de la captura en aquest període: fins a quin dia i quins dies s'han perdut. */
    const estatCaptura = h('p.ajuda', { dataset: { f: 'captura-estat' }, hidden: true });
    demanaCaptura().then((d) => {
      if (!d || !N.esData(q.inici) || !N.esData(q.fi) || !N.esData(d.avui) || d.avui < q.inici) return;
      const fi = d.avui < q.fi ? d.avui : q.fi;
      const est = ambParte; // el que segueix només parla de les estacions que tenen parte
      if (!est.length) return;
      const falta = (dia) => est.filter((k) => !((d.dies[dia] || {})[k]));
      const perduts = [];
      for (let t = Date.parse(`${q.inici}T00:00:00Z`); t <= Date.parse(`${fi}T00:00:00Z`); t += 864e5) {
        const dia = new Date(t).toISOString().slice(0, 10);
        const sense = falta(dia);
        if (!sense.length || dia === d.avui) continue;
        perduts.push(sense.length === est.length ? a(dia) : `${a(dia)} (${N.llista(sense.map((k) => comu.estacions[k].nom))})`);
      }
      const darrer = Object.keys(d.dies).filter((dia) => dia >= q.inici && falta(dia).length < est.length).sort().pop();
      const avuiPendent = falta(d.avui).length > 0;
      estatCaptura.hidden = false;
      estatCaptura.textContent = [
        darrer ? `Captura diària · darrer parte: ${a(darrer)}` : 'Captura diària · encara no hi ha cap parte d’aquest període',
        avuiPendent ? 'el d’avui encara no ha arribat (surt cap a les 8 del matí)' : '',
        perduts.length ? `sense parte: ${N.llista(perduts)}; aquests dies no compten ni com a oberts ni com a tancats` : '',
      ].filter(Boolean).join(' · ');
      estatCaptura.classList.toggle('falta', perduts.length > 0);
    });
    const col = (titol, sota) => h('th', titol, h('small', sota));
    return h('section.bloc', { dataset: { f: 'estacions-q' } },
      pas(n, te('est.titol')),
      h('p.ajuda', 'Dades d’FGC, les mateixes per a les tres marques. Només cal escriure-hi les visites acumulades: la resta surt sola.'),
      senseParte.length ? h('p.ajuda', { dataset: { f: 'a-ma' } }, `${N.llista(senseParte.map((k) => comu.estacions[k].nom))} no és d’FGC i no té parte automàtic: les visites, els dies oberts, els km i les pistes s’hi escriuen a mà. El que es deixi buit surt a la web amb un guió.`) : null,
      h('div.taula-dades.taula-estacions', h('table',
        h('thead', h('tr', h('th', 'Estació'), col('Visites acumulades', `s’escriuen a mà · fins al ${a(q.fi)}`), col('Dies oberts', 'automàtic'), col('Km oberts', 'automàtic'), col('Pistes obertes', 'automàtic'))),
        h('tbody', est.map(fila)))),
      h('p.ajuda', 'Visites: l’acumulat de la temporada que dona FGC, tal com ve. Dies oberts, km i pistes: la web els agafa cada dia del parte d’FGC, sense haver de publicar. Els dies oberts es compten des de l’inici del període; els km i les pistes són els del dia, amb la data al costat, i una estació tancada hi surt amb un guió. A Vall de Núria compta el Cremallera: un dia obert és un dia amb el Cremallera en marxa, i la web diu si avui funciona. El que escriguis en aquestes tres columnes només es veu si la captura falla.'),
      estatCaptura);
  }

  /* ---------- últim pas: què falta i cap a «Publicar» ---------- */
  function pendents() {
    const r = ED.revisio().filter((x) => x.nivell !== 'nota');
    const b = r.filter((x) => x.nivell === 'bloqueja').length;
    return [
      !r.length ? h('p.tot-be', 'Tot a punt: no falta res.') : null,
      r.length ? h('p.ajuda', b ? `${b === 1 ? 'Hi ha un punt que impedeix' : `Hi ha ${b} punts que impedeixen`} publicar.` : 'Res no impedeix publicar. Aquests avisos convé mirar-los.') : null,
      U.avisos(r, { ves: true }),
    ];
  }
  function publica(n) {
    return h('section.bloc', { dataset: { f: 'pendents' } }, pas(n, 'Publica'),
      h('p.ajuda', 'El que escrius es desa sol, però el client no veu res fins que publiques.'),
      viu(pendents),
      h('div.p-botons', boto('Revisa i publica', () => ED.ves({ p: 'publicar' }), { classe: 'principal', f: 'ves-publicar' })));
  }

  /** L'índex dels passos: queda enganxat a dalt, porta a cada bloc i marca el que es té al davant. */
  let espia = null;
  function index(blocs) {
    const pantalla = U.$('#pantalla');
    const nav = h('nav.est-index.passos', { 'aria-label': 'Passos de la quinzena' },
      blocs.map(([nom, el], i) => h('button', { type: 'button', onclick: () => {
        const d = el.getBoundingClientRect().top - pantalla.getBoundingClientRect().top;
        pantalla.scrollTo({ top: pantalla.scrollTop + d - nav.offsetHeight - 8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      } }, h('b', String(i + 1)), nom)));
    if (espia) espia.abort();
    espia = new AbortController();
    const marca = () => {
      if (!nav.isConnected) return;
      const on = blocs.findIndex(([, el]) => el === ED.vista.blocAlDavant());
      [...nav.children].forEach((b, i) => { if (i === on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    };
    pantalla.addEventListener('scroll', marca, { passive: true, signal: espia.signal });
    setTimeout(marca, 0);
    return nav;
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
    if (Mp < 0) estat = 'Encara no s’ha publicat res: el client no veu cap web.';
    else if (Mp === M) estat = 'És la quinzena que el client veu ara. El que hi canviïs no es veurà fins que tornis a publicar.';
    else if (Mp < M) estat = `És una quinzena nova: el client encara veu la quinzena ${nomQ(Q[Mp])}.`;
    else estat = `Atenció: el client ja veu una quinzena posterior (${nomQ(Q[Mp])}). Si publiques aquesta, la web tornarà enrere.`;

    const selector = h('select', { dataset: { f: 'tria-quinzena' }, onchange: () => obre(selector.value) },
      Q.map((x, i) => h('option', { value: x.id, selected: i === M }, `${i + 1} · ${nomQ(x)}${i === Mp ? ' · publicada' : ''}`)));

    const hero = window.HERO ? window.HERO.de(ED.doc.marca.id) : null;
    const perBlocs = !!(hero && hero.blocs);
    const capcalera = h('header.p-cap',
        h('p.p-sobre', `Quinzena ${M + 1} de ${Q.length} · Temporada ${comu.temporada.nom || ''}`),
        h('h1', `Quinzena ${nomQ(q)}`),
        h('p.p-nota', estat),
        h('div.p-botons',
          Mp === M && seguent ? boto(`Comença la quinzena següent: ${nomQ(seguent)}`, () => obre(seguent.id), { classe: 'principal', f: 'obre-seguent' }) : null,
          Mp >= 0 && Mp !== M ? boto('Torna a la quinzena publicada', () => obre(Q[Mp].id)) : null,
          camp('Canvia de quinzena', selector, { classe: 'en-linia' })));
    if (perBlocs) {
      // En l'ordre de la web de la marca (hero.ordre): si les estacions hi van primer, aquí també.
      const estPrimer = Array.isArray(hero.ordre) && hero.ordre.indexOf('estacions') > -1 && hero.ordre.indexOf('estacions') < hero.ordre.indexOf('novetats');
      const te = deLaWeb();
      const fets = [['Període', (n) => periode(M, q, n)]];
      const est = [te('est.titol'), (n) => estacionsQ(M, q, n)];
      const acc = [[te('nov.activacions'), (n) => blocAcc(M, 'activacio', veu, n)], [te('nov.comunicacio'), (n) => blocAcc(M, 'comunicacio', veu, n)]];
      fets.push(...(estPrimer ? [est, ...acc] : [...acc, est]), ['Publica', (n) => publica(n)]);
      const blocs = fets.map(([nom, fes], i) => [nom, fes(i + 1)]);
      arrel.append(capcalera, index(blocs), blocs.map(([, el]) => el), altres(M));
      return;
    }
    arrel.append(capcalera, portada(M, q, veu), accions(M), estacionsQ(M, q, 0), publica(0), altres(M));
  };
})();
