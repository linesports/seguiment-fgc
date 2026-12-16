/* Dades d'FGC per estació i quinzena (comunes a totes les marques) i calendari de la temporada.
   No té pantalla pròpia (checkpoint del 15/12): les dades de cada quinzena s'entren a «Aquesta quinzena»
   i el calendari és a «Configuració». La fitxa de cada estació (nom, cotes, domini, posició al mapa) no
   canvia durant la temporada i ja no s'edita des d'aquí: és a dades/comu.json. */
(function () {
  const { N, h, camp, entrada, data, boto } = window.U;
  const ED = window.ED;

  const nomQ = (q) => (N.esData(q.inici) && N.esData(q.fi) ? N.nomQuinzena(q) : 'sense dates');

  /* Una cel·la de la taula: crea el període quan s'hi escriu i el treu si queda buit. */
  const cella = (k, qid, c) => ({
    get v() { return (((ED.comu.estacions[k].periodes || {})[qid]) || {})[c]; },
    set v(x) {
      const e = ED.comu.estacions[k];
      const Pd = (e.periodes = e.periodes || {});
      const p = (Pd[qid] = Pd[qid] || {});
      if (x == null) delete p[c]; else p[c] = x;
      if (!Object.keys(p).length) delete Pd[qid];
    },
  });
  ED.cella = cella;

  /* Visites acumulades de la temporada, que és l'única xifra de visites que s'escriu i que surt a la web.
     Ensenya el mateix que la web (N.acumulatDe): la xifra escrita o, en dades d'abans, la suma dels períodes.
     Les visites de cada període (acumulat menys l'acumulat anterior) es dedueixen soles i es guarden per al
     report de final de temporada: no s'escriuen ni es veuen enlloc. */
  function derivaVisites(k) {
    const Q = ED.comu.quinzenes;
    const e = ED.comu.estacions[k];
    Q.forEach((q, i) => {
      const a = cella(k, q.id, 'acumulat').v;
      if (!N.esNum(a)) return;
      const abans = i ? N.acumulatDe(e, Q, i - 1) : 0;
      cella(k, q.id, 'visites').v = N.esNum(abans) && a >= abans ? a - abans : null;
    });
  }
  ED.acumulat = (k, i) => ({
    get v() { return N.acumulatDe(ED.comu.estacions[k], ED.comu.quinzenes, i); },
    set v(x) {
      const qid = ED.comu.quinzenes[i].id;
      cella(k, qid, 'acumulat').v = x;
      if (x == null) cella(k, qid, 'visites').v = null; // buidar la casella buida també la web
      derivaVisites(k);
    },
  });

  /** El calendari de la temporada: les dates de cada quinzena. El dia de publicació no s'escriu: és el dia que es publica. */
  ED.calendari = function () {
    const { comu, doc } = ED;
    const Q = comu.quinzenes;
    const usada = (q) => q.id === doc.quinzena || (ED.publicat && ED.publicat.font.doc.quinzena === q.id) || N.net(((doc.quinzenes || {})[q.id] || {}).titular)
      || comu.ordre.some((k) => (comu.estacions[k].periodes || {})[q.id]);
    const afegeix = () => {
      const u = Q[Q.length - 1];
      let n = Q.length + 1;
      while (Q.some((q) => q.id === `q${String(n).padStart(2, '0')}`)) n++;
      const inici = N.esData(u.fi) ? N.mesDia(u.fi, 1) : '';
      const fi = inici ? N.mesDia(inici, 14) : '';
      Q.push({ id: `q${String(n).padStart(2, '0')}`, inici, fi });
      if (fi && fi > comu.temporada.fi) comu.temporada.fi = fi;
      ED.canvi(); ED.pinta();
    };
    return [
      h('p.ajuda', `Les dates de cada quinzena. Són les mateixes per a les tres marques. La que es prepara també es pot canviar des de «Aquesta quinzena».`),
      h('div.parell.tres',
        camp('Nom de la temporada', entrada(comu.temporada, 'nom', { placeholder: '2026–27' })),
        camp('Primer dia', data(comu.temporada, 'inici')), camp('Darrer dia', data(comu.temporada, 'fi'))),
      h('div.taula-dades', h('table',
        h('thead', h('tr', h('th', 'Quinzena'), h('th', 'Comença'), h('th', 'Acaba'), h('th', ''))),
        h('tbody', Q.map((q, i) => h('tr',
          h('th', { scope: 'row' }, String(i + 1), q.id === doc.quinzena ? h('small', 'la que es prepara') : null),
          h('td', data(q, 'inici', { f: `cal-inici-${q.id}` })), h('td', data(q, 'fi', { f: `cal-fi-${q.id}` })),
          h('td', i === Q.length - 1 && Q.length > 1 && !usada(q) ? boto('Treu', () => { Q.pop(); ED.canvi(); ED.pinta(); }, { classe: 'discret' }) : null)))))),
      boto('Afegeix una quinzena al final', afegeix),
    ];
  };
  ED.nomQ = nomQ;
})();
