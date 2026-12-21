/* Model: tot el que la pàgina necessita saber, derivat del document publicat (window.DADES)
   o de l'esborrany que envia l'editor. Cap funció toca el DOM.
   La web quinzenal només ensenya la quinzena publicada: les dades de les anteriors hi són
   (serviran per al report de final de temporada), però aquí no es pinten. */
(function () {
  const N = window.NUCLI;

  window.creaModel = function (D) {
    const { fmt, dec, curta, llarga, interval, dia, mes, MES, MES_DE } = N;
    const t = N.textos(D);
    const ORDRE = D.ordre;
    const EST = D.estacions;
    const unica = ORDRE.length === 1;
    const nomEst = (k) => (EST[k] ? EST[k].nom : k);
    const paraula = (n, clau) => t(`comu.${clau}${n === 1 ? 'Un' : 'Molts'}`);
    const quants = (n, clau) => `${fmt(n)} ${paraula(n, clau)}`;
    const numeral = (n) => N.NUM[n] || String(n);

    const Q = D.quinzenes.map((q, i) => ({
      ...q,
      i,
      n: String(i + 1).padStart(2, '0'),
      nom: N.nomQuinzena(q),
      curt: N.curtQuinzena(q),
      veu: { titular: q.titular || '', text: q.text || '' },
    }));
    // La quinzena publicada és una dada: la web no en pot triar cap altra.
    const M = Math.max(0, Q.findIndex((q) => q.id === D.publicada));
    const qDe = (d) => N.quinzenaDe(Q, d);

    const TIPUS = Object.fromEntries(D.tipus.map((x) => [x.id, x]));
    const LLOCS = Object.fromEntries((D.llocs || []).map((l) => [l.id, l]));
    const lloc = (a) => {
      if (a.estacions.length) return a.estacions.map(nomEst).join(' · ');
      if (a.lloc) return (LLOCS[a.lloc] || {}).nom || t('comu.fora');
      return t('selector.totes');
    };

    const ACCIONS = D.accions
      .filter((a) => TIPUS[a.tipus] && N.esData(a.data))
      .map((a) => ({
        ...a,
        mitjans: N.visibles(a.mitjans, '9999'),
        q: qDe(a.data),
        comuna: !a.estacions.length,
        tip: TIPUS[a.tipus],
        valor: a.valor || 0,
        quan: interval(a.data, a.fins),
        on: lloc(a),
      }))
      .sort((a, b) => a.data.localeCompare(b.data));

    const deQuinzena = (i) => ACCIONS.filter((a) => a.q === i);
    const suma = (llista) => llista.reduce((x, a) => x + a.valor, 0);

    /* Les xifres de la portada: les tres primeres de D.fets que tinguin valor. */
    function fets(llista) {
      return D.fets
        .map((f) => { const l = llista.filter((a) => a.tipus === f.tipus); return [suma(l), f.text, l]; })
        .filter((x) => x[0])
        .slice(0, 3);
    }

    /* Les accions de la quinzena, agrupades per on han passat: cada estació de la marca,
       cada lloc de fora d'estació i, al final, les comunes a totes (newsletter, sortejos).
       Dins de cada grup, primer les que tenen fotografies. «sense» són les estacions que no
       han tingut cap acció pròpia. */
    function grups(i) {
      const l = deQuinzena(i);
      const ordena = (x) => x.sort((a, b) => (b.mitjans.length ? 1 : 0) - (a.mitjans.length ? 1 : 0) || a.data.localeCompare(b.data));
      const out = [];
      for (const k of ORDRE) {
        const x = l.filter((a) => a.estacions.includes(k));
        if (x.length) out.push({ clau: k, nom: nomEst(k), meta: EST[k].comarca || '', accions: ordena(x) });
      }
      for (const ll of D.llocs || []) {
        const x = l.filter((a) => a.comuna && a.lloc === ll.id);
        if (x.length) out.push({ clau: `lloc-${ll.id}`, nom: ll.nom, meta: t('comu.fora'), accions: ordena(x) });
      }
      const comunes = l.filter((a) => a.comuna && !(a.lloc && LLOCS[a.lloc]));
      if (comunes.length) out.push({ clau: 'totes', nom: t('nov.grupComu'), meta: '', accions: ordena(comunes) });
      return { grups: out, sense: ORDRE.filter((k) => !l.some((a) => a.estacions.includes(k))), total: l.length };
    }

    /* La fotografia de portada: la que ha triat el PM o, si no, la primera de la quinzena. */
    function portada(i) {
      const l = deQuinzena(i);
      const tria = Q[i].portada || {};
      let a = l.find((x) => x.id === tria.accio && x.mitjans.some((f) => f.tipus === 'imatge' && f.src === tria.src));
      let f = a && a.mitjans.find((x) => x.src === tria.src);
      if (!a) {
        a = l.find((x) => x.mitjans.some((y) => y.tipus === 'imatge'));
        f = a && a.mitjans.find((y) => y.tipus === 'imatge');
      }
      if (!a) return null;
      const triada = f.src === tria.src;
      return { accio: a, foto: f, i: a.mitjans.indexOf(f), x: triada && N.esNum(tria.x) ? tria.x : 50, y: triada && N.esNum(tria.y) ? tria.y : 50 };
    }

    /* Presència física */
    const suports = (i, s) => D.suports.filter((x) => ORDRE.includes(x.estacio) && N.actiu(x, Q[i].fi) && (s === 'totes' || x.estacio === s));
    const nSuports = (i, s) => suports(i, s).reduce((x, y) => x + (y.quantitat || 0), 0);
    // Els punts de venda es van treure el 21/12/2026: la web no n'ensenya cap, encara que les dades en portin.
    const punts = () => [];
    const fotosSuports = (i, s) => suports(i, s).flatMap((x) => N.visibles(x.mitjans, Q[i].fi).filter((f) => f.tipus === 'imatge'));
    /* els suports que tenen alguna fotografia visible, cadascun amb les seves (la primera és la del quadre) */
    const ambFotos = (i, s) => suports(i, s).map((x) => ({ x, fotos: N.visibles(x.mitjans, Q[i].fi).filter((f) => f.tipus === 'imatge') })).filter((y) => y.fotos.length);
    const PLURAL = Object.fromEntries(D.formats.map((f) => [f.nom, f.plural]));
    const format = (x) => (x.quantitat === 1 ? x.format.toLowerCase() : PLURAL[x.format] || x.format.toLowerCase());
    function formats(i, s) {
      const mapa = new Map();
      suports(i, s).forEach((x) => mapa.set(x.format, (mapa.get(x.format) || 0) + x.quantitat));
      // en singular quan només n'hi ha un («1 columna», no «1 columnes»), com a la fitxa de cada estació
      return [...mapa].sort((a, b) => b[1] - a[1]).map(([f, n]) => ({ nom: format({ format: f, quantitat: n }), n }));
    }

    /* Posició de cada estació sobre el mapa de corbes (els límits són els del relleu). */
    const LIM = D.mapa || { oest: 0, est: 1, sud: 0, nord: 1 };
    const posicio = (k) => ({
      x: ((EST[k].lon - LIM.oest) / (LIM.est - LIM.oest)) * 100,
      y: ((LIM.nord - EST[k].lat) / (LIM.nord - LIM.sud)) * 100,
    });

    /* On va l'etiqueta de cada punt del mapa. Cada estació pot dur-ne una de fixada («etiqueta»);
       les altres se situen al primer costat on no xoquen amb cap punt, cap etiqueta ni el marc.
       Mides en percentatge del mapa: l'amplada depèn del nom; l'alçada és la de dues línies. */
    function etiquetes() {
      const ALT = 11;
      const P = ORDRE.map((k) => ({ k, ...posicio(k), w: Math.max(nomEst(k).length * 1.05, 9) }));
      const caixa = (p, c) => {
        if (c === 'esquerra') return [p.x - 2.4 - p.w, p.y - ALT / 2, p.x - 2.4, p.y + ALT / 2];
        if (c === 'dalt') return [p.x - p.w / 2, p.y - 5 - ALT, p.x + p.w / 2, p.y - 5];
        if (c === 'baix') return [p.x - p.w / 2, p.y + 5, p.x + p.w / 2, p.y + 5 + ALT];
        return [p.x + 2.4, p.y - ALT / 2, p.x + 2.4 + p.w, p.y + ALT / 2];
      };
      const xoca = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
      const posades = [];
      const on = {};
      const fixa = (p, c) => { on[p.k] = c; posades.push(caixa(p, c)); };
      P.filter((p) => EST[p.k].etiqueta).forEach((p) => fixa(p, EST[p.k].etiqueta));
      P.filter((p) => !EST[p.k].etiqueta).sort((a, b) => b.x - a.x).forEach((p) => {
        const lliure = ['dreta', 'esquerra', 'baix', 'dalt'].find((c) => {
          const b = caixa(p, c);
          if (b[0] < 0 || b[2] > 100 || b[1] < -8 || b[3] > 112) return false;
          return !posades.some((x) => xoca(b, x)) && !P.some((o) => o.k !== p.k && xoca(b, [o.x - 1.5, o.y - 4, o.x + 1.5, o.y + 4]));
        });
        fixa(p, lliure || 'dreta');
      });
      return on;
    }

    /* Dades de les estacions (FGC) de la quinzena. Totes són opcionals: una columna
       sense cap dada no es pinta i, sense cap columna, l'apartat no surt. */
    function estacio(k, i) {
      const p = (EST[k].periodes || {})[Q[i].id] || {};
      const num = (v) => (N.esNum(v) ? v : null);
      // Dies oberts, km i pistes surten de la captura diària (N.viu) quan n'hi ha del període; si no, del que s'ha publicat.
      const viu = N.resumViu(N.viu, k, Q[i]);
      return {
        k, nom: nomEst(k), comarca: EST[k].comarca, viu,
        // «visites» és l'acumulat de la temporada fins al final del període (checkpoint del 15/12)
        dies: viu && viu.de ? viu.dies : num(p.diesOberts), visites: num(N.acumulatDe(EST[k], Q, i)), km: viu ? viu.km : num(p.km), pistes: viu ? viu.pistes : num(p.pistes),
        kmTotal: (EST[k].domini || {}).km, pistesTotal: (EST[k].domini || {}).pistes,
      };
    }
    function taulaEstacions(i) {
      const files = ORDRE.map((k) => estacio(k, i));
      // amb captura, km i pistes es pinten encara que totes les estacions siguin tancades (surt un guió a cadascuna)
      return { files, camps: ['dies', 'visites', 'km', 'pistes'].filter((c) => files.some((e) => e[c] != null || (e.viu && (c === 'km' || c === 'pistes')))) };
    }

    return {
      D, Q, M, ORDRE, EST, TIPUS, ACCIONS, MES, MES_DE, unica, t,
      fmt, dec, curta, llarga, interval, nomEst, dia, mes, paraula, quants, numeral,
      deQuinzena, suma, fets, grups, portada,
      suports, nSuports, punts, fotosSuports, ambFotos, format, formats, posicio, etiquetes,
      estacio, taulaEstacions,
    };
  };
})();
