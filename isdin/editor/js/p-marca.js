/* «On es veu la marca»: suports de marca i punts de venda de cada estació.
   Es veu una estació cada vegada (pestanyes), com al selector de l'apartat 02 de la web. */
(function () {
  const U = window.U;
  const { N, h, uid, camp, entrada, data, numero, boto, enllac, viu, surt, avisa, confirma, demana } = U;
  const ED = window.ED;
  const P = (window.PANTALLES = window.PANTALLES || {});

  const nomEst = (k) => (ED.comu.estacions[k] || { nom: 'Sense estació' }).nom;

  function total() {
    const m = ED.model();
    if (!m) return h('p.ajuda', 'Ara mateix no es poden calcular els totals.');
    const dia = N.curta(m.Q[m.M].fi);
    const n = m.nSuports(m.M, 'totes');
    const np = m.punts(m.M, 'totes').length;
    return [
      surt('total-suports', [h('b', N.fmt(n)), ` ${n === 1 ? 'suport' : 'suports'} de marca actius el ${dia}`],
        m.ORDRE.map((k) => ({ text: `${nomEst(k)} · ${N.quants(m.suports(m.M, k).length, 'emplaçament', 'emplaçaments')}`, valor: N.fmt(m.nSuports(m.M, k)), ves: { p: 'marca', k } })),
        'La suma de les quantitats dels suports que ja tenen alta i no tenen baixa aquell dia.'),
      surt('total-punts', [h('b', N.fmt(np)), np === 1 ? ' punt de venda actiu' : ' punts de venda actius'],
        m.punts(m.M, 'totes').map((p) => ({ text: `${p.nom} · ${nomEst(p.estacio)}`, valor: '1', ves: { p: 'marca', id: p.id } }))),
    ];
  }

  async function formatNou(s) {
    const r = await demana({
      titol: 'Format de suport nou', text: 'La web escriu el plural quan n’hi ha més d’un.',
      camps: [{ clau: 'nom', etiqueta: 'Nom, en singular', placeholder: 'Lona' }, { clau: 'plural', etiqueta: 'Plural, en minúscules', placeholder: 'lones' }],
    });
    if (r) {
      if (!ED.doc.formats.some((f) => f.nom === r.nom)) ED.doc.formats.push({ nom: r.nom, plural: r.plural });
      s.format = r.nom;
      ED.canvi();
    }
    ED.pinta();
  }

  function suport(s) {
    const formats = ED.doc.formats.map((f) => f.nom);
    if (s.format && !formats.includes(s.format)) formats.push(s.format);
    const sel = h('select', { dataset: { f: `format-${s.id}` }, onchange: () => { if (sel.value === '+') return formatNou(s); s.format = sel.value; ED.canvi(); } },
      s.format ? null : h('option', { value: '', selected: true }, '— Tria —'),
      formats.map((f) => h('option', { value: f, selected: s.format === f }, f)), h('option', { value: '+' }, 'Afegeix un format…'));
    const obert = ED.sel.suport === s.id;
    const n = (s.mitjans || []).length;
    return h('li.suport', { dataset: { f: `s-${s.id}` } },
      h('div.suport-camps.de-suport',
        camp('Format', sel), camp('Quantitat', numero(s, 'quantitat', { f: `quantitat-${s.id}` }), { classe: 'curt' }),
        camp('Emplaçament', entrada(s, 'ubicacio', { placeholder: 'On és, dins l’estació', f: `ubicacio-${s.id}` }), { classe: 'ample' }),
        camp('Alta', data(s, 'inici', { f: `inici-${s.id}` })), camp('Baixa', data(s, 'fi'))),
      h('div.suport-peu',
        enllac(obert ? 'Amaga les fotografies' : n ? `Fotografies (${n})` : 'Afegeix-hi fotografies', () => { ED.sel.suport = obert ? null : s.id; ED.pinta(); }),
        boto('Duplica', () => { const b = { ...N.clona(s), id: uid('suport'), mitjans: [] }; ED.doc.suports.splice(ED.doc.suports.indexOf(s) + 1, 0, b); ED.canvi(); ED.pinta(); }, { classe: 'discret' }),
        boto('Esborra', async () => {
          if (!(await confirma({ titol: 'Esborra el suport', cos: h('p', 'Esborra’l només si era un error. Si el suport s’ha retirat, posa-hi la data de baixa: així la web el deixa d’ensenyar a partir d’aquell dia.'), accepta: 'Esborra', perill: true }))) return;
          ED.doc.suports = ED.doc.suports.filter((x) => x.id !== s.id); ED.canvi(); ED.pinta(); avisa('Suport esborrat. Pots desfer-ho amb «Desfés».');
        }, { classe: 'discret' })),
      obert ? U.galeria({ troba: () => ED.doc.suports.find((x) => x.id === s.id), ambData: true, buit: 'Aquest suport encara no té fotografies. A la web surten a la fitxa de l’estació.' }) : null);
  }

  function punt(p) {
    return h('li.suport', { dataset: { f: `s-${p.id}` } },
      h('div.suport-camps',
        camp('Nom del punt de venda', entrada(p, 'nom', { f: `nom-${p.id}` }), { classe: 'ample' }),
        camp('Alta', data(p, 'inici', { f: `inici-${p.id}` })), camp('Baixa', data(p, 'fi'))),
      h('div.suport-peu', boto('Esborra', () => { ED.doc.punts = ED.doc.punts.filter((x) => x.id !== p.id); ED.canvi(); ED.pinta(); avisa('Punt de venda esborrat. Pots desfer-ho amb «Desfés».'); }, { classe: 'discret' })));
  }

  function estacio(k, orfes) {
    const { doc } = ED;
    const sup = doc.suports.filter((s) => (orfes ? !doc.marca.estacions.includes(s.estacio) : s.estacio === k));
    const pv = doc.punts.filter((p) => (orfes ? !doc.marca.estacions.includes(p.estacio) : p.estacio === k));
    if (orfes && !sup.length && !pv.length) return null;
    const afegeixSuport = () => {
      const s = { id: uid('suport'), estacio: k, format: '', ubicacio: '', quantitat: 1, inici: '', fi: '', mitjans: [] };
      doc.suports.push(s); ED.canvi(); ED.pinta();
      const el = document.querySelector(`[data-f="format-${s.id}"]`); if (el) el.focus();
    };
    const afegeixPunt = () => {
      const p = { id: uid('punt'), estacio: k, nom: '', inici: '', fi: '' };
      doc.punts.push(p); ED.canvi(); ED.pinta();
      const el = document.querySelector(`[data-f="nom-${p.id}"]`); if (el) el.focus();
    };
    const nom = orfes ? 'Sense estació' : nomEst(k);
    // el mateix bloc d'estació que a «Aquesta quinzena»: la capçalera diu sempre de quina estació és el que es toca
    return h('section.est.est-fitxa', { class: orfes ? 'falta' : '' },
      h('header.est-cap', { dataset: { f: `e-${orfes ? 'orfes' : k}` } },
        h('div.est-nom', h('h3', nom), orfes ? null : h('span', (ED.comu.estacions[k] || {}).comarca || '')),
        orfes ? null : viu(() => {
          const m = ED.model();
          return m && m.ORDRE.includes(k) ? `${N.quants(m.nSuports(m.M, k), 'suport actiu', 'suports actius')} · ${N.quants(m.punts(m.M, k).length, 'punt de venda', 'punts de venda')}` : '';
        }, 'span.est-compte')),
      h('div.est-cos',
        orfes ? h('p.ajuda', 'Són d’una estació que la marca ja no té. Esborra’ls o torna a activar l’estació a «Textos».') : viu(() => {
          const m = ED.model();
          return m && m.ORDRE.includes(k) ? `Actius el ${N.curta(m.Q[m.M].fi)}: ${N.quants(m.nSuports(m.M, k), 'suport', 'suports')} en ${N.quants(m.suports(m.M, k).length, 'emplaçament', 'emplaçaments')}. Al mapa de la web, la rodona de ${nom} creix amb aquest nombre.` : '';
        }, 'p.ajuda'),
        h('h3', 'Suports de marca'),
        sup.length ? h('ul.suports', sup.map(suport)) : h('p.buit', orfes ? 'Cap suport.' : `Cap suport a ${nom}.`),
        orfes ? null : h('div.p-botons', boto(`Afegeix un suport a ${nom}`, afegeixSuport, { f: `nou-suport-${k}` })),
        h('h3', 'Punts de venda'),
        pv.length ? h('ul.suports', pv.map(punt)) : h('p.buit', orfes ? 'Cap punt de venda.' : `Cap punt de venda a ${nom}.`),
        orfes ? null : h('div.p-botons', boto(`Afegeix un punt de venda a ${nom}`, afegeixPunt, { f: `nou-punt-${k}` }))));
  }

  /** Pestanyes d'estació: es veu una estació cada vegada, com al selector de l'apartat 02 de la web. */
  function pestanyes(est, k, hiHaOrfes) {
    const tria = (x) => {
      ED.sel.estMarca = x;
      ED.sel.suport = null;
      ED.pinta();
      // si ja s'havia baixat per la llista, la nova estació comença a dalt, sota les pestanyes
      const p = document.querySelector('#pantalla');
      const a = document.querySelector('.pestanyes-ancora');
      if (a) { const y = p.scrollTop + a.getBoundingClientRect().top - p.getBoundingClientRect().top; if (p.scrollTop > y) p.scrollTop = y; }
      if (x !== 'orfes') ED.vista.ves({ seccio: 'presencia', estacio: x });
    };
    const quants = (x) => viu(() => { const m = ED.model(); return m && m.ORDRE.includes(x) ? N.fmt(m.nSuports(m.M, x)) : ''; }, 'b');
    return h('nav.est-index.pestanyes', { 'aria-label': 'Tria l’estació' },
      est.map((x) => h('button', { type: 'button', 'aria-pressed': x === k ? 'true' : 'false', title: 'Suports actius', onclick: () => tria(x), dataset: { f: `tria-${x}` } }, nomEst(x), quants(x))),
      hiHaOrfes ? h('button', { type: 'button', class: 'falta', 'aria-pressed': k === 'orfes' ? 'true' : 'false', onclick: () => tria('orfes') }, 'Sense estació') : null);
  }

  P.marca = function (arrel) {
    const { comu, doc } = ED;
    const est = comu.ordre.filter((k) => doc.marca.estacions.includes(k));
    const orfes = estacio('', true);
    let k = ED.sel.estMarca;
    if (k && k !== 'orfes' && !est.includes(k)) k = 'orfes'; // un suport d'una estació que la marca ja no té
    if (!k || (k === 'orfes' && !orfes)) k = est[0] || (orfes ? 'orfes' : '');
    ED.sel.estMarca = k;
    arrel.append(
      h('header.p-cap', h('p.p-sobre', 'Manteniment · apartat 02 de la web'), h('h1', 'On es veu la marca'),
        h('p.p-nota', 'Suports de marca i punts de venda de cada estació. Es carrega un cop a l’inici de temporada i no cal tocar-ho cada quinzena: només quan es posa o es retira un suport (amb la data de baixa). La web ensenya els que són actius el darrer dia de la quinzena.')),
      h('section.bloc', h('h2', 'Totals que veu el client'), viu(total)),
      h('section.accions-q',
        h('div.bloc-cap', h('h2', 'Suports i punts de venda, per estació')),
        h('p.ajuda', 'Tria l’estació: es veu una estació cada vegada, com al selector de la web, i la vista prèvia l’acompanya. El número és el de suports actius.'),
        h('div.pestanyes-ancora'),
        pestanyes(est, k, !!orfes),
        k === 'orfes' ? orfes : k ? estacio(k, false) : null));
  };
})();
