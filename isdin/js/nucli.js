/* Nucli compartit per la web del client, l'editor del PM i el servidor local.
   Un sol model de dades: «comu» (estacions, calendari i dades d'FGC, iguals per a totes les
   marques) i «doc» (tot el que és d'una marca). La web llegeix el resultat de publicable().
   Cap funció toca el DOM ni el disc.
   Versió quinzenal: el format de les dades és el mateix que el de la web completa (09); aquí
   només se n'ensenya la quinzena publicada, i la revisió no demana res que la web no pinti. */
(function (g) {
  'use strict';

  /* ---------- dates i xifres ---------- */
  const MES = ['gen.', 'febr.', 'març', 'abr.', 'maig', 'juny', 'jul.', 'ag.', 'set.', 'oct.', 'nov.', 'des.'];
  const MES_DE = ['de gener', 'de febrer', 'de març', 'd’abril', 'de maig', 'de juny', 'de juliol', 'd’agost', 'de setembre', 'd’octubre', 'de novembre', 'de desembre'];
  const MES_NOM = ['Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny', 'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre'];
  const DIA = ['dg.', 'dl.', 'dt.', 'dc.', 'dj.', 'dv.', 'ds.'];
  const NUM = ['zero', 'una', 'dues', 'tres', 'quatre', 'cinc', 'sis', 'set', 'vuit', 'nou', 'deu'];

  const utc = (s) => new Date(s + 'T12:00:00Z');
  const esData = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(utc(s).getTime()) && utc(s).toISOString().slice(0, 10) === s;
  const dia = (s) => +s.slice(8);
  const mes = (s) => +s.slice(5, 7) - 1;
  const mesDia = (s, n) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const diesEntre = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const dec = (n) => String(n).replace('.', ',');
  const curta = (s) => `${dia(s)} ${MES[mes(s)]}`;
  const llarga = (s) => `${dia(s)} ${MES_DE[mes(s)]} de ${s.slice(0, 4)}`;
  const interval = (a, b) => (!b || b === a ? curta(a) : mes(a) === mes(b) ? `${dia(a)}–${dia(b)} ${MES[mes(a)]}` : `${curta(a)} – ${curta(b)}`);
  const apostrofa = (n) => n === 1 || n === 11;
  // «de l’1 al 15 de febrer», «del 16 al 28 de febrer» i, si passa de mes, «del 20 de desembre al 5 de gener»
  const nomQuinzena = (q) => `${apostrofa(dia(q.inici)) ? 'de l’' : 'del '}${dia(q.inici)}${mes(q.inici) === mes(q.fi) ? '' : ` ${MES_DE[mes(q.inici)]}`} ${apostrofa(dia(q.fi)) ? 'a l’' : 'al '}${dia(q.fi)} ${MES_DE[mes(q.fi)]}`;
  const curtQuinzena = (q) => (mes(q.inici) === mes(q.fi) ? `${dia(q.inici)}–${dia(q.fi)} ${MES[mes(q.fi)]}` : `${curta(q.inici)} – ${curta(q.fi)}`);
  /** A quina quinzena (índex) cau una data: la primera que no ha acabat aquell dia. */
  const quinzenaDe = (Q, d) => { const i = Q.findIndex((q) => d <= q.fi); return i < 0 ? Q.length - 1 : i; };
  const net = (t) => String(t == null ? '' : t).trim();
  const esNum = (v) => typeof v === 'number' && Number.isFinite(v);
  const clona = (x) => JSON.parse(JSON.stringify(x));
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /** Visites acumulades de la temporada d'una estació al final del període Q[i]: la xifra que dona FGC
      (periodes.<id>.acumulat). Les dades d'abans del 16/12 només tenien les visites de cada període:
      per a aquelles, l'acumulat és la suma fins a aquell període. null si no n'hi ha cap dada. */
  function acumulatDe(e, Q, i) {
    const P = (e && e.periodes) || {};
    const p = P[(Q[i] || {}).id] || {};
    if (esNum(p.acumulat)) return p.acumulat;
    if (!esNum(p.visites)) return null;
    let s = 0;
    for (let j = 0; j <= i; j++) { const x = P[Q[j].id] || {}; if (esNum(x.acumulat)) s = x.acumulat; else if (esNum(x.visites)) s += x.visites; }
    return s;
  }

  /* ---------- textos fixos de la web ----------
     «base» és el text per defecte; doc.textos només desa els que el PM ha canviat.
     Entre claus, les dades que la web hi posa: {marca}, {data}, {estacio}… */
  const TEXTOS = [
    ['Capçalera', 'pagina.titol', 'Títol de la pestanya del navegador', '{marca} a les estacions d’FGC · {data}'],
    ['Capçalera', 'nav.novetats', 'Menú · apartat de les accions', 'Continguts'],
    ['Capçalera', 'nav.presencia', 'Menú · on es veu la marca', 'On es veu'],
    ['Capçalera', 'nav.estacions', 'Menú · les estacions', 'Estacions'],
    ['Capçalera', 'barra.actualitzat', 'Data d’actualització', 'Actualitzat el {data}'],
    ['Capçalera', 'salta', 'Enllaç per saltar al contingut (teclat)', 'Ves al contingut'],

    ['Aquesta quinzena', 'nov.titol', 'Títol de l’apartat', 'Aquesta quinzena'],
    ['Aquesta quinzena', 'nov.titularBuit', 'Titular quan no se n’escriu cap', 'Quinzena {quinzena}'],
    ['Aquesta quinzena', 'nov.compte', 'Comptador de quinzena', 'Quinzena {n} de {total}'],
    ['Aquesta quinzena', 'nov.fotos', 'Què hi ha en obrir una acció: fotografies', '{fotografies}'],
    ['Aquesta quinzena', 'nov.fotosVideo', 'Què hi ha en obrir una acció: fotografies i vídeo', '{fotografies} i vídeo'],
    ['Aquesta quinzena', 'nov.llista', 'Títol de la llista d’accions', 'Les accions, una a una'],
    ['Aquesta quinzena', 'nov.activacions', 'Desplegable d’activacions (marques amb accions en dos blocs)', 'Activacions'],
    ['Aquesta quinzena', 'nov.comunicacio', 'Desplegable de comunicació (marques amb accions en dos blocs)', 'Comunicació'],
    ['Aquesta quinzena', 'nov.comCanal', 'Comunicació · canal que surt a la capçalera', 'Instagram'],
    ['Aquesta quinzena', 'nov.comCal', 'Comunicació · títol del minicalendari', 'Dies de publicació'],
    ['Aquesta quinzena', 'nov.comAnt', 'Comunicació · botó del carrusel cap enrere', 'Històries anteriors'],
    ['Aquesta quinzena', 'nov.comSeg', 'Comunicació · botó del carrusel endavant', 'Històries següents'],
    ['Aquesta quinzena', 'nov.grupComu', 'Grup de les accions comunes (newsletter, sortejos)', 'A totes les estacions'],
    ['Aquesta quinzena', 'nov.sense', 'Estacions sense cap acció pròpia', 'Sense acció pròpia aquesta quinzena: {estacions}. La marca hi continua visible cada dia amb {suports}.', 1],
    ['Aquesta quinzena', 'nov.buit', 'Quinzena sense cap acció', 'Aquesta quinzena no hi ha hagut accions noves.', 1],

    ['On es veu la marca', 'on.titol', 'Títol de l’apartat', 'On es veu la marca'],
    ['On es veu la marca', 'on.meta', 'Subtítol', 'Suports actius el {data}.'],
    ['On es veu la marca', 'selector.totes', 'Selector d’estació · primera opció', 'Totes les estacions'],
    ['On es veu la marca', 'on.total', 'Text del total de suports', '{suports} de marca a {n} estacions'],
    ['On es veu la marca', 'on.puntsUn', 'Punts de venda · un', 'cafeteria amb {marca} a la carta'],
    ['On es veu la marca', 'on.puntsMolts', 'Punts de venda · diversos', 'cafeteries amb {marca} a la carta'],
    ['On es veu la marca', 'on.estacioTotal', 'Fitxa d’estació · text del total', '{suports} en {emplacaments}'],
    ['On es veu la marca', 'on.puntFitxa', 'Fitxa d’estació · punt de venda', '{marca} a la carta'],
    ['On es veu la marca', 'on.estacioPeu', 'Fitxa d’estació · peu del relleu', '{estacio} · corbes de nivell cada 50 m'],

    ['Les estacions', 'est.titol', 'Títol de l’apartat', 'Les estacions'],
    ['Les estacions', 'est.meta', 'Subtítol', 'Com han anat les estacions d’FGC aquesta quinzena, amb dades de l’operador.', 1],
    ['Les estacions', 'est.colEstacio', 'Taula · estació', 'Estació'],
    ['Les estacions', 'est.colDies', 'Taula · dies oberts', 'Dies oberts'],
    ['Les estacions', 'est.colVisites', 'Taula · visites acumulades de la temporada', 'Visites acumulades'],
    ['Les estacions', 'est.colKm', 'Taula · km oberts', 'Km oberts'],
    ['Les estacions', 'est.colPistes', 'Taula · pistes', 'Pistes'],
    ['Les estacions', 'est.subQuinzena', 'Taula · el període (sota dies oberts)', '{periode}'],
    ['Les estacions', 'est.subAcumulat', 'Taula · fins quan compten les visites acumulades', 'temporada, fins al {data}'],
    ['Les estacions', 'est.subDia', 'Taula · el dia (sota km i pistes)', 'el {data}'],
    ['Les estacions', 'est.de', 'Taula · «de» (3,5 de 45)', 'de {total}'],
    ['Les estacions', 'est.cremalleraObert', 'Vall de Núria · el Cremallera funciona', 'Cremallera obert'],
    ['Les estacions', 'est.cremalleraTancat', 'Vall de Núria · el Cremallera no funciona', 'Cremallera tancat'],

    ['Peu', 'peu.contacteTitol', 'Títol del contacte', 'El teu contacte'],
    ['Peu', 'peu.xifresTitol', 'Títol de «com es llegeixen les xifres»', 'Com es llegeixen les xifres'],
    ['Peu', 'peu.xifres', 'Com es llegeixen les xifres', 'Les impressions són de les publicacions als canals de les estacions. La newsletter es mesura en obertures i els sortejos, en participacions. Les visites són accessos a l’estació acumulats des de l’inici de la temporada, amb dades d’FGC.', 1],
    ['Peu', 'peu.legal', 'Línia legal', 'Seguiment privat del patrocini de {marca} a les estacions d’FGC · Temporada {temporada} · LINE Sports & Entertainment', 1],
    ['Peu', 'peu.drets', 'Drets i confidencialitat (marques amb disseny sobri)', '© {any} LINE Sports & Entertainment. Tots els drets reservats. Document confidencial per a ús intern de {marca}: no se’n permet la difusió sense autorització. Dades de les estacions: FGC.', 1],

    ['Paraules que es repeteixen', 'comu.fora', 'Accions fora d’estació', 'Fora d’estació'],
    ['Paraules que es repeteixen', 'comu.video', 'Etiqueta de vídeo', 'Vídeo'],
    ['Paraules que es repeteixen', 'comu.tanca', 'Botó de tancar el visor', 'Tanca'],
    ['Paraules que es repeteixen', 'comu.mostra', 'Etiqueta de dades de mostra', 'Dades de mostra'],
    ['Paraules que es repeteixen', 'comu.fotografiaUn', 'fotografia', 'fotografia'],
    ['Paraules que es repeteixen', 'comu.fotografiaMolts', 'fotografies', 'fotografies'],
    ['Paraules que es repeteixen', 'comu.historiaUn', 'història (captura de story)', 'història'],
    ['Paraules que es repeteixen', 'comu.historiaMolts', 'històries', 'històries'],
    ['Paraules que es repeteixen', 'comu.publicacioUn', 'publicació', 'publicació'],
    ['Paraules que es repeteixen', 'comu.publicacioMolts', 'publicacions', 'publicacions'],
    ['Paraules que es repeteixen', 'comu.suportUn', 'suport', 'suport'],
    ['Paraules que es repeteixen', 'comu.suportMolts', 'suports', 'suports'],
    ['Paraules que es repeteixen', 'comu.accioUn', 'acció', 'acció'],
    ['Paraules que es repeteixen', 'comu.accioMolts', 'accions', 'accions'],
    ['Paraules que es repeteixen', 'comu.emplacamentUn', 'emplaçament', 'emplaçament'],
    ['Paraules que es repeteixen', 'comu.emplacamentMolts', 'emplaçaments', 'emplaçaments'],
  ].map(([grup, clau, nom, base, llarg]) => ({ grup, clau, nom, base, llarg: !!llarg }));
  const BASE = Object.fromEntries(TEXTOS.map((x) => [x.clau, x.base]));

  /** t('clau', { vars }) amb els textos del document. {marca} hi és sempre. */
  const textos = (D) => (clau, vars) => {
    const v = D.textos && net(D.textos[clau]) ? D.textos[clau] : BASE[clau] || '';
    return v.replace(/\{(\w+)\}/g, (tot, k) => (vars && vars[k] != null ? vars[k] : k === 'marca' ? D.marca.nom : tot));
  };

  /* ---------- compondre i tallar ---------- */

  /** Uneix les dades comunes i les de la marca en el document que llegeix la web. */
  function compon(comu, doc) {
    const ordre = (comu.ordre || []).filter((k) => (doc.marca.estacions || []).includes(k) && comu.estacions[k]);
    return {
      versio: 2,
      mostra: !!comu.mostra,
      publicada: doc.quinzena,
      marca: doc.marca,
      textos: doc.textos || {},
      tipus: doc.tipus, pautes: doc.pautes, fets: doc.fets, formats: doc.formats, llocs: doc.llocs || [],
      temporada: comu.temporada,
      mapa: comu.mapa,
      quinzenes: comu.quinzenes.map((q) => ({ ...q, titular: '', text: '', ...((doc.quinzenes || {})[q.id] || {}) })),
      ordre,
      estacions: Object.fromEntries(ordre.map((k) => [k, comu.estacions[k]])),
      accions: doc.accions, suports: doc.suports, punts: doc.punts,
    };
  }

  const actiu = (x, d) => esData(x.inici) && x.inici <= d && (!x.fi || x.fi >= d);
  const visibles = (l, d) => (l || []).filter((x) => x.publica !== false && (!x.data || x.data <= d));

  /** Treu tot el que és posterior a la quinzena publicada: la web del client no pot mirar el futur. */
  function talla(D0) {
    const D = clona(D0);
    const M = D.quinzenes.findIndex((q) => q.id === D.publicada);
    if (M < 0) return D;
    const fi = D.quinzenes[M].fi;
    D.quinzenes = D.quinzenes.map((q, i) => (i <= M ? q : { id: q.id, inici: q.inici, fi: q.fi, publicada: q.publicada, titular: '', text: '' }));
    const ids = new Set(D.quinzenes.slice(0, M + 1).map((q) => q.id));
    for (const k of D.ordre) {
      const e = D.estacions[k];
      e.periodes = Object.fromEntries(Object.entries(e.periodes || {}).filter(([id]) => ids.has(id)));
    }
    D.accions = D.accions.filter((a) => esData(a.data) && a.data <= fi).map((a) => ({ ...a, mitjans: visibles(a.mitjans, '9999') }));
    D.suports = D.suports.filter((s) => esData(s.inici) && s.inici <= fi).map((s) => ({ ...s, mitjans: visibles(s.mitjans, fi) }));
    // Els punts de venda es van treure el 21/12/2026 (no n'hi haurà): si l'esborrany encara en té, no es publiquen.
    D.punts = [];
    return D;
  }
  const publicable = (comu, doc) => talla(compon(comu, doc));

  /** Fitxers de recursos/ que fa servir un document publicat (per copiar-los a la carpeta de sortida). */
  function fitxers(D) {
    const f = new Set();
    const posa = (x) => { if (x && typeof x === 'string' && !/^(data|blob|https?):/.test(x)) f.add(x); };
    posa(D.marca.logo && D.marca.logo.sobreFosc); posa(D.marca.logo && D.marca.logo.sobreClar);
    posa(D.mapa && D.mapa.src);
    for (const k of D.ordre) { posa(D.estacions[k].corbes); posa(D.estacions[k].logo); }
    for (const x of [...D.accions, ...D.suports]) for (const m of x.mitjans || []) { posa(m.src); posa(m.poster); }
    return [...f];
  }

  /* ---------- validació d'estructura (en carregar i en desar) ---------- */

  function valida(comu, doc) {
    const e = [];
    const cal = (ok, text) => { if (!ok) e.push(text); };
    const obj = (x) => x && typeof x === 'object' && !Array.isArray(x);
    cal(obj(comu), 'Falten les dades comunes.');
    cal(obj(doc), 'Falten les dades de la marca.');
    if (e.length) return e;
    cal(obj(comu.temporada) && esData(comu.temporada.inici) && esData(comu.temporada.fi), 'La temporada no té dates d’inici i de final.');
    cal(Array.isArray(comu.quinzenes) && comu.quinzenes.length > 0, 'El calendari no té cap quinzena.');
    cal(Array.isArray(comu.ordre) && obj(comu.estacions), 'Falta la llista d’estacions.');
    if (e.length) return e;
    const ids = new Set();
    for (const q of comu.quinzenes) {
      cal(obj(q) && net(q.id), 'Hi ha una quinzena sense identificador.');
      cal(!ids.has(q.id), `La quinzena ${q.id} està repetida.`);
      ids.add(q.id);
    }
    for (const k of comu.ordre) {
      const s = comu.estacions[k];
      cal(obj(s) && net(s.nom), `L’estació ${k} no té nom.`);
      if (!obj(s)) continue;
      cal(esNum(s.lat) && esNum(s.lon), `L’estació ${k} no té posició.`);
      cal(s.periodes == null || obj(s.periodes), `Les dades de l’estació ${k} no tenen el format esperat.`);
      for (const [id, p] of Object.entries(s.periodes || {})) {
        for (const c of ['visites', 'acumulat', 'diesOberts', 'km', 'pistes']) cal(p[c] == null || (esNum(p[c]) && p[c] >= 0), `${s.nom}, ${id}: «${c}» no és un número.`);
      }
    }
    cal(obj(doc.marca) && net(doc.marca.id) && net(doc.marca.nom), 'La marca no té identificador o nom.');
    cal(obj(doc.marca) && Array.isArray(doc.marca.estacions), 'La marca no té la llista d’estacions.');
    for (const c of ['tipus', 'pautes', 'fets', 'formats', 'accions', 'suports', 'punts']) cal(Array.isArray(doc[c]), `Falta la llista «${c}».`);
    if (e.length) return e;
    cal(doc.quinzenes == null || obj(doc.quinzenes), 'Els textos de les quinzenes no tenen el format esperat.');
    cal(doc.textos == null || obj(doc.textos), 'Els textos fixos no tenen el format esperat.');
    const repetits = (l, nom) => { const v = new Set(); for (const x of l) { cal(obj(x) && net(x.id), `Hi ha ${nom} sense identificador.`); if (obj(x)) { cal(!v.has(x.id), `Identificador repetit: ${x.id}.`); v.add(x.id); } } };
    repetits(doc.tipus, 'un tipus d’acció'); repetits(doc.accions, 'una acció'); repetits(doc.suports, 'un suport'); repetits(doc.punts, 'un punt de venda');
    for (const a of doc.accions) {
      if (!obj(a)) continue;
      cal(a.valor == null || (esNum(a.valor) && a.valor >= 0), `«${net(a.titol) || a.id}»: la xifra no és un número.`);
      cal(Array.isArray(a.estacions), `«${net(a.titol) || a.id}»: falta la llista d’estacions.`);
      cal(a.mitjans == null || Array.isArray(a.mitjans), `«${net(a.titol) || a.id}»: les fotografies no tenen el format esperat.`);
      cal(a.metriques == null || Array.isArray(a.metriques), `«${net(a.titol) || a.id}»: les xifres lliures no tenen el format esperat.`);
    }
    for (const s of doc.suports) if (obj(s)) cal(s.quantitat == null || (esNum(s.quantitat) && s.quantitat >= 0), `Suport ${s.id}: la quantitat no és un número.`);
    return e;
  }

  /* ---------- revisió abans de publicar ---------- */

  /* Les columnes de la taula d'estacions. «visites» és l'acumulat de la temporada (acumulatDe). */
  const CAMPS_ESTACIO = [['visites', 'visites acumulades'], ['diesOberts', 'dies oberts'], ['km', 'km oberts'], ['pistes', 'pistes']];

  /** Llista de { nivell: 'bloqueja' | 'avisa' | 'nota', text, ves } per a la quinzena que es publica. */
  function revisa(comu, doc, pub) {
    const it = [];
    const add = (nivell, text, ves) => it.push({ nivell, text, ves: ves || null });
    const Q = comu.quinzenes;
    const T = comu.temporada;
    const M = Q.findIndex((q) => q.id === doc.quinzena);

    // calendari
    Q.forEach((q, i) => {
      const ves = i === M ? { p: 'quinzena', camp: 'periode' } : { p: 'textos', bloc: 'calendari' };
      if (!esData(q.inici) || !esData(q.fi)) return add('bloqueja', `La quinzena ${i + 1} del calendari no té les dates completes.`, ves);
      if (q.fi < q.inici) add('bloqueja', `La quinzena ${i + 1} del calendari acaba abans de començar.`, ves);
      if (i && esData(Q[i - 1].fi) && q.inici <= Q[i - 1].fi) add('bloqueja', `La quinzena ${i + 1} del calendari se solapa amb l’anterior.`, ves);
      else if (i && esData(Q[i - 1].fi) && diesEntre(Q[i - 1].fi, q.inici) > 1) add('avisa', `Entre les quinzenes ${i} i ${i + 1} del calendari queden dies sense assignar.`, ves);
      if (q.inici < T.inici || q.fi > T.fi) add('avisa', `La quinzena ${i + 1} surt de les dates de la temporada.`, ves);
    });
    if (M < 0) { add('bloqueja', 'No hi ha cap quinzena triada per publicar.', { p: 'quinzena' }); return it; }
    const q = Q[M];
    if (!esData(q.inici) || !esData(q.fi)) return it;
    const nomQ = nomQuinzena(q);

    // la veu de la quinzena (des del checkpoint del 10/12 la portada ensenya sempre el període: no hi ha titular per revisar)
    const veu = (doc.quinzenes || {})[q.id] || {};

    // tipus i files
    const tipus = new Map(doc.tipus.map((t) => [t.id, t]));
    for (const t of doc.tipus) if (!net(t.nom) || !net(t.unitat)) add('bloqueja', `El tipus d’acció «${net(t.nom) || 'sense nom'}» no té nom o unitat.`, { p: 'textos', bloc: 'tipus' });
    for (const p of doc.fets) if (!tipus.has(p.tipus)) add('bloqueja', 'Una xifra de la portada fa servir un tipus d’acció que ja no existeix.', { p: 'textos', bloc: 'tipus' });

    // accions
    const mitja = (m, nom, ves) => {
      if (m.publica === false) return;
      if (!net(m.alt)) add('bloqueja', `${m.tipus === 'video' ? 'El vídeo' : 'Una fotografia'} de ${nom} no té text alternatiu.`, ves);
      if (m.tipus === 'video' && !net(m.poster)) add('bloqueja', `El vídeo de ${nom} no té imatge de portada.`, ves);
    };
    let futures = 0;
    let ambFoto = false;
    const deLaQuinzena = [];
    for (const a of doc.accions) {
      const nom = `«${net(a.titol) || 'acció sense títol'}»`;
      const ves = { p: 'accions', id: a.id };
      if (!esData(a.data)) { add('bloqueja', `${nom} no té data.`, ves); continue; }
      if (a.data > q.fi) { futures++; continue; }
      if (a.data < q.inici) continue;
      if (a.data < T.inici || a.data > T.fi) add('bloqueja', `${nom} té la data fora de la temporada (${curta(a.data)}).`, ves);
      if (net(a.fins) && !esData(a.fins)) add('bloqueja', `${nom} té una data final que no és vàlida.`, ves);
      else if (a.fins && a.fins < a.data) add('bloqueja', `${nom} acaba abans de començar.`, ves);
      else if (a.fins && a.fins > T.fi) add('bloqueja', `${nom} acaba fora de la temporada (${curta(a.fins)}).`, ves);
      if (!a.totes && !(a.estacions || []).length) add('bloqueja', `${nom} no té estació ni «totes les estacions».`, ves);
      for (const k of a.estacions || []) if (!doc.marca.estacions.includes(k)) add('bloqueja', `${nom} és en una estació que la marca no patrocina.`, ves);
      if (!net(a.titol)) add('bloqueja', `Una acció del ${curta(a.data)} no té títol.`, ves);
      if (!tipus.has(a.tipus)) add('bloqueja', `${nom} no té tipus d’acció.`, ves);
      // les captures de comunicació no demanen text alternatiu: la web hi posa el títol i el dia
      const esCom = (tipus.get(a.tipus) || {}).bloc === 'comunicacio';
      for (const m of a.mitjans || []) if (!esCom || m.tipus === 'video') mitja(m, nom, ves);
      // la data de cada captura posa el punt al calendari de comunicació: fora del període no en posa
      const fora = (a.mitjans || []).filter((m) => m.publica !== false && esData(m.data) && (m.data < q.inici || m.data > q.fi)).length;
      if (fora) add('avisa', `${nom} té ${fora === 1 ? 'una captura' : `${fora} captures`} amb data fora del període: compta${fora === 1 ? '' : 'en'} com a història, però no surt${fora === 1 ? '' : 'en'} al calendari.`, ves);
      // Una publicació de comunicació es compta per captures (històries): no li cal xifra. Una activació
      // n'ha de tenir alguna, la principal o una de les lliures (metriques).
      const tip = tipus.get(a.tipus);
      const lliures = (Array.isArray(a.metriques) ? a.metriques : []).some((x) => x && x.valor != null && String(x.valor).trim() !== '');
      if (tip && tip.bloc === 'comunicacio') {
        if (!(a.mitjans || []).some((m) => m.publica !== false)) add('nota', `${nom} (${curta(a.data)}) no té cap captura: no surt a «Comunicació».`, ves);
      } else if (!(a.valor > 0) && !lliures) add('avisa', `${nom} (${curta(a.data)}) no té cap xifra.`, ves);
      deLaQuinzena.push(a);
      if ((a.mitjans || []).some((m) => m.publica !== false && m.tipus === 'imatge')) ambFoto = true;
    }
    if (!deLaQuinzena.length) add('avisa', `La quinzena ${nomQ} no té cap acció.`, { p: 'accions' });
    else if (!ambFoto) add('avisa', 'La quinzena no té cap fotografia: la portada sortirà només amb el text.', { p: 'quinzena', camp: 'portada' });
    const portada = veu.portada;
    if (portada && portada.accio && !deLaQuinzena.some((a) => a.id === portada.accio && (a.mitjans || []).some((m) => m.src === portada.src && m.publica !== false))) {
      add('avisa', 'La fotografia triada per a la portada ja no hi és: es farà servir la primera de la quinzena.', { p: 'quinzena', camp: 'portada' });
    }
    if (futures) add('nota', `${futures === 1 ? 'Una acció té' : `${futures} accions tenen`} data posterior al ${curta(q.fi)} i no es ${futures === 1 ? 'publica' : 'publiquen'} encara.`, { p: 'accions' });

    // suports i punts de venda
    // Un suport o punt de venda acabat d'afegir i sense res escrit no ha de barrar la publicació: no té data d'alta
    // i, per tant, no surt a la web. Només s'avisa que hi és.
    const aOn = (k) => (comu.estacions[k] ? ` a ${comu.estacions[k].nom}` : '');
    for (const s of doc.suports) {
      const nom = `El suport «${[net(s.format), net(s.ubicacio)].filter(Boolean).join(' · ') || 'sense nom'}»`;
      const ves = { p: 'marca', id: s.id };
      if (!net(s.format) && !net(s.ubicacio) && !net(s.inici) && !net(s.fi) && !(s.mitjans || []).length) {
        add('nota', `Hi ha un suport buit${aOn(s.estacio)}: no es publica. Omple’l o esborra’l.`, ves);
        continue;
      }
      if (!doc.marca.estacions.includes(s.estacio)) add('bloqueja', `${nom} no té estació.`, ves);
      if (!net(s.format)) add('bloqueja', `${nom} no té format.`, ves);
      if (!net(s.ubicacio)) add('bloqueja', `${nom} no té emplaçament.`, ves);
      if (!(esNum(s.quantitat) && s.quantitat > 0)) add('bloqueja', `${nom} no té quantitat.`, ves);
      if (!esData(s.inici)) add('bloqueja', `${nom} no té data d’alta.`, ves);
      else if (net(s.fi) && (!esData(s.fi) || s.fi < s.inici)) add('bloqueja', `${nom} té una data de baixa anterior a l’alta.`, ves);
      for (const m of visibles(s.mitjans, q.fi)) mitja(m, nom.replace(/^El/, 'el'), ves);
    }
    // (els punts de venda ja no es revisen: no es publiquen)

    // estacions
    const ordre = comu.ordre.filter((k) => doc.marca.estacions.includes(k));
    if (!ordre.length) add('bloqueja', 'La marca no té cap estació.', { p: 'textos', bloc: 'marca' });
    // Les dades d'estació són opcionals: una columna sense cap dada no surt a la web i, si no n'hi
    // ha cap, l'apartat 03 tampoc. Només s'avisa d'una columna a mig omplir.
    const periode = (k) => ((comu.estacions[k].periodes || {})[q.id]) || {};
    const dada = (k, c) => (c === 'visites' ? acumulatDe(comu.estacions[k], Q, M) : periode(k)[c]);
    const casella = (k, c) => ({ p: 'quinzena', camp: `${c === 'visites' ? 'acumulat' : c}-${k}` });
    // Dies oberts, km i pistes surten de la captura diària (/estacions): el que s'hi escriu és només la reserva
    // per si la captura falla, i no es reclama. Les visites acumulades sí que s'entren a mà.
    const faltenV = ordre.filter((k) => !esNum(dada(k, 'visites')));
    if (ordre.length && faltenV.length === ordre.length) add('nota', 'No hi ha visites acumulades d’aquesta quinzena: «Les estacions» sortirà només amb els dies oberts, els km i les pistes de la captura diària.', { p: 'quinzena', camp: 'estacions-q' });
    else if (faltenV.length) add('avisa', `Falten les visites acumulades ${deNom(llista(faltenV.map((k) => comu.estacions[k].nom)))}: a la taula hi sortirà un guió.`, casella(faltenV[0], 'visites'));
    for (const k of ordre) {
      const e = comu.estacions[k];
      const p = periode(k);
      // les visites acumulades no poden baixar d'un període al següent
      const pa = M > 0 ? acumulatDe(e, Q, M - 1) : 0;
      if (esNum(p.acumulat) && esNum(pa) && p.acumulat < pa) add('avisa', `${e.nom}: les visites acumulades (${fmt(p.acumulat)}) són menys que les del període anterior (${fmt(pa)}).`, casella(k, 'visites'));
      if (esNum(p.diesOberts) && p.diesOberts > diesEntre(q.inici, q.fi) + 1) add('avisa', `${e.nom}: més dies oberts que dies té la quinzena.`, casella(k, 'diesOberts'));
      if (e.domini && esNum(p.km) && p.km > e.domini.km) add('avisa', `${e.nom}: més km oberts que km té l’estació.`, casella(k, 'km'));
      if (e.domini && esNum(p.pistes) && p.pistes > e.domini.pistes) add('avisa', `${e.nom}: més pistes obertes que pistes té l’estació.`, casella(k, 'pistes'));
      if (!doc.suports.some((s) => s.estacio === k && actiu(s, q.fi))) add('avisa', `${e.nom} no té cap suport de marca actiu el ${curta(q.fi)}.`, { p: 'marca', k });
    }

    // xifres que canvien molt respecte de la versió publicada
    if (pub) {
      const abans = new Map(pub.doc.accions.map((a) => [a.id, a]));
      for (const a of doc.accions) {
        const v = abans.get(a.id);
        if (!v || !(v.valor > 0) || !esNum(a.valor) || v.valor === a.valor) continue;
        const r = a.valor / v.valor;
        if (r > 1.5 || r < 0.67) add('avisa', `La xifra de «${net(a.titol)}» (${curta(a.data)}) canvia molt respecte de la publicada: de ${fmt(v.valor)} a ${fmt(a.valor)}.`, { p: 'accions', id: a.id });
      }
      const iPub = pub.comu.quinzenes.findIndex((x) => x.id === q.id);
      for (const k of ordre) {
        const a = iPub < 0 || !pub.comu.estacions[k] ? null : acumulatDe(pub.comu.estacions[k], pub.comu.quinzenes, iPub);
        const b = acumulatDe(comu.estacions[k], Q, M);
        if (a > 0 && esNum(b) && a !== b && (b / a > 1.3 || b / a < 0.77)) add('avisa', `Les visites acumulades ${deNom(comu.estacions[k].nom)} canvien molt respecte de les publicades: de ${fmt(a)} a ${fmt(b)}.`, casella(k, 'visites'));
      }
    }
    if (comu.mostra) add('nota', 'Les dades estan marcades com a dades de mostra: la web ho indica amb una etiqueta.', { p: 'textos', bloc: 'marca' });
    return it;
  }

  /* ---------- què ha canviat respecte de la versió publicada ---------- */

  const llista = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} i ${l[l.length - 1]}`);
  // «una acció», «un punt de venda»: el gènere el diu la primera paraula
  const quants = (n, un, molts) => `${n === 1 ? (/(a|ció)$/.test(un.split(' ')[0]) ? 'una' : 'un') : fmt(n)} ${n === 1 ? un : molts}`;
  /** «de Vallter», «d’Espot» */
  const deNom = (nom) => (/^[aeiouàèéíòóúh]/i.test(net(nom)) ? `d’${net(nom)}` : `de ${net(nom)}`);

  /** Frases, en llenguatge del PM, del que canvia a la web entre dos documents publicables. */
  function canvis(A, B) {
    const f = [];
    if (!A) {
      const q = B.quinzenes.find((x) => x.id === B.publicada);
      return [`És la primera publicació: quinzena ${q ? nomQuinzena(q) : ''}, amb ${quants(B.accions.length, 'acció', 'accions')}.`];
    }
    const qB = B.quinzenes.find((x) => x.id === B.publicada);
    const tipus = new Map(B.tipus.map((t) => [t.id, t]));
    if (A.publicada !== B.publicada && qB) f.push(`Publiques una quinzena nova: ${nomQuinzena(qB)}.`);
    // veu
    const vA = new Map(A.quinzenes.map((q) => [q.id, q]));
    for (const q of B.quinzenes) {
      const a = vA.get(q.id) || {};
      const parts = [];
      if (net(a.titular) !== net(q.titular)) parts.push('el titular');
      if (net(a.text) !== net(q.text)) parts.push('l’entradeta');
      if (!igual(a.portada || null, q.portada || null)) parts.push('la fotografia de portada');
      if (parts.length && esData(q.inici) && esData(q.fi)) f.push(`${net(a.titular) || net(a.text) ? 'Has canviat' : 'Has posat'} ${llista(parts)} de la quinzena ${nomQuinzena(q)}.`);
    }
    // accions
    const aA = new Map(A.accions.map((a) => [a.id, a]));
    const aB = new Map(B.accions.map((a) => [a.id, a]));
    const noves = B.accions.filter((a) => !aA.has(a.id));
    const fora = A.accions.filter((a) => !aB.has(a.id));
    const nomA = (a) => `«${net(a.titol) || 'sense títol'}» (${esData(a.data) ? curta(a.data) : 'sense data'})`;
    if (noves.length) f.push(`Has afegit ${quants(noves.length, 'acció', 'accions')}: ${llista(noves.slice(0, 6).map(nomA))}${noves.length > 6 ? ' i més' : ''}.`);
    if (fora.length) f.push(`Has esborrat ${quants(fora.length, 'acció', 'accions')}: ${llista(fora.slice(0, 6).map(nomA))}.`);
    for (const b of B.accions) {
      const a = aA.get(b.id);
      if (!a || igual(a, b)) continue;
      if ((a.valor || 0) !== (b.valor || 0)) {
        const u = tipus.has(b.tipus) ? ` ${tipus.get(b.tipus).unitat}` : '';
        f.push(`Has canviat la xifra de ${nomA(b)}: de ${fmt(a.valor || 0)} a ${fmt(b.valor || 0)}${u}.`);
      }
      const parts = [];
      if (net(a.titol) !== net(b.titol)) parts.push('el títol');
      if (net(a.text) !== net(b.text)) parts.push('el text');
      if (a.data !== b.data || (a.fins || '') !== (b.fins || '')) parts.push('les dates');
      if (a.tipus !== b.tipus) parts.push('el tipus');
      if (!igual([a.estacions, !!a.totes, a.lloc || ''], [b.estacions, !!b.totes, b.lloc || ''])) parts.push('les estacions');
      if (!igual(a.mitjans || [], b.mitjans || [])) parts.push('les fotografies');
      if (!igual(a.metriques || [], b.metriques || [])) parts.push('les xifres lliures');
      if (parts.length) f.push(`Has canviat ${llista(parts)} de ${nomA(b)}.`);
    }
    // suports i punts
    const dif = (lA, lB, un, molts, nom) => {
      const mA = new Map(lA.map((x) => [x.id, x]));
      const mB = new Map(lB.map((x) => [x.id, x]));
      const n = lB.filter((x) => !mA.has(x.id));
      const d = lA.filter((x) => !mB.has(x.id));
      const c = lB.filter((x) => mA.has(x.id) && !igual(mA.get(x.id), x));
      if (n.length) f.push(`Has afegit ${quants(n.length, un, molts)}: ${llista(n.slice(0, 5).map(nom))}.`);
      if (d.length) f.push(`Has tret ${quants(d.length, un, molts)}: ${llista(d.slice(0, 5).map(nom))}.`);
      if (c.length) f.push(`Has canviat ${quants(c.length, un, molts)}: ${llista(c.slice(0, 5).map(nom))}.`);
    };
    const nomEst = (k) => (B.estacions[k] || A.estacions[k] || { nom: k }).nom;
    dif(A.suports, B.suports, 'suport', 'suports', (s) => `${net(s.format).toLowerCase()} a ${net(s.ubicacio)} (${nomEst(s.estacio)})`);
    dif(A.punts, B.punts, 'punt de venda', 'punts de venda', (p) => net(p.nom));
    // estacions
    const nouP = [];
    for (const q of B.quinzenes) {
      const estrenades = B.ordre.filter((k) => !((A.estacions[k] || {}).periodes || {})[q.id] && (B.estacions[k].periodes || {})[q.id]);
      if (estrenades.length) nouP.push(nomQuinzena(q));
      for (const k of B.ordre) {
        const a = ((A.estacions[k] || {}).periodes || {})[q.id];
        const b = (B.estacions[k].periodes || {})[q.id];
        if (!a || !b || igual(a, b)) continue;
        // les visites del període (a.visites) són la resta de dos acumulats i es fan soles: no es diuen
        const parts = CAMPS_ESTACIO.filter(([c]) => c !== 'visites' && a[c] !== b[c]).map(([c, n]) => `${n}, de ${a[c] == null ? '—' : dec(a[c])} a ${b[c] == null ? '—' : dec(b[c])}`);
        if (a.acumulat !== b.acumulat) parts.unshift(`visites acumulades, de ${a.acumulat == null ? '—' : fmt(a.acumulat)} a ${b.acumulat == null ? '—' : fmt(b.acumulat)}`);
        if (parts.length) f.push(`Has canviat les dades ${deNom(nomEst(k))} de la quinzena ${nomQuinzena(q)}: ${parts.join('; ')}.`);
      }
    }
    if (nouP.length) f.push(`Has entrat les dades d’estació de la quinzena ${llista(nouP)}.`);
    const fitxa = (e) => ({ nom: e.nom, comarca: e.comarca, cota: e.cota, domini: e.domini });
    const fitxes = B.ordre.filter((k) => A.estacions[k] && !igual(fitxa(A.estacions[k]), fitxa(B.estacions[k])));
    if (fitxes.length) f.push(`Has canviat la fitxa ${deNom(llista(fitxes.map(nomEst)))}.`);
    const cal = (q) => [q.id, q.inici, q.fi];
    if (!igual(A.quinzenes.map(cal), B.quinzenes.map(cal)) || !igual(A.temporada, B.temporada)) f.push('Has canviat el calendari de la temporada.');
    // textos i configuració
    const claus = new Set([...Object.keys(A.textos || {}), ...Object.keys(B.textos || {})]);
    const nt = [...claus].filter((k) => net((A.textos || {})[k]) !== net((B.textos || {})[k])).length;
    if (nt) f.push(`Has canviat ${quants(nt, 'text fix', 'textos fixos')} de la web.`);
    if (!igual([A.tipus, A.pautes, A.fets, A.formats, A.llocs], [B.tipus, B.pautes, B.fets, B.formats, B.llocs])) f.push('Has canviat els tipus d’acció, les xifres de la portada o els formats de suport.');
    if (!igual(A.marca, B.marca)) f.push('Has canviat les dades de la marca (nom, logotip, contacte o estacions).');
    if (!!A.mostra !== !!B.mostra) f.push(B.mostra ? 'Has marcat les dades com a dades de mostra.' : 'Has tret l’etiqueta de dades de mostra.');
    if (!f.length && !igual(A, B)) f.push('Hi ha canvis menors que no alteren cap text ni cap xifra.');
    return f;
  }

  /* ---------- estat de les estacions en viu ---------- */
  /** De les captures diàries (el que respon /estacions: { avui, dies: { <dia>: { <estació>: { oberta, km, pistes } } } })
      al que la web ensenya d'una estació per a un període:
        dies   dies oberts del període, comptats entre els dies que tenen dada (un dia sense captura no compta ni com
               a obert ni com a tancat);   de   quants dies del període tenen dada;   fins   el darrer d'aquests dies;
        km i pistes   els del darrer parte (dia), que és el d'avui encara que el període ja s'hagi acabat; mai
               acumulats. null (un guió a la web) si aquell dia l'estació era tancada o no tenia cap km ni cap pista.
        cremallera   a Vall de Núria, si el Cremallera funcionava aquell dia (cert o fals); null a la resta.
      Torna null si el període encara no ha començat o no hi ha cap dada d'aquesta estació des que va començar:
      llavors la web ensenya el que hi ha publicat. */
  function resumViu(viu, k, q) {
    if (!viu || !viu.dies || typeof viu.dies !== 'object' || !q || !esData(q.inici) || !esData(q.fi)) return null;
    const avui = esData(viu.avui) ? viu.avui : null;
    let dies = 0;
    let de = 0;
    let fins = '';
    let darrer = null;
    let dia = '';
    for (const d of Object.keys(viu.dies).sort()) {
      if (!esData(d) || d < q.inici || (avui && d > avui)) continue;
      const e = (viu.dies[d] || {})[k];
      if (!e || typeof e.oberta !== 'boolean') continue;
      // on hi ha Cremallera (Vall de Núria), un dia obert és un dia amb el Cremallera en marxa
      if (d <= q.fi) { de++; if (typeof e.cremallera === 'boolean' ? e.cremallera : e.oberta) dies++; fins = d; }
      darrer = e;
      dia = d;
    }
    if (!darrer) return null;
    const oberts = (x) => (esNum(x) && x >= 0 ? x : null);
    const res = !darrer.oberta || !(darrer.km > 0 || darrer.pistes > 0);
    return { dies, de, fins, dia, km: res ? null : oberts(darrer.km), pistes: res ? null : oberts(darrer.pistes), cremallera: typeof darrer.cremallera === 'boolean' ? darrer.cremallera : null };
  }

  g.NUCLI = {
    viu: null, // el que ha respost /estacions; l'omple js/app.js i el llegeix js/model.js
    resumViu,
    MES, MES_DE, MES_NOM, DIA, NUM, TEXTOS, BASE,
    utc, esData, dia, mes, mesDia, diesEntre, fmt, dec, curta, llarga, interval, nomQuinzena, curtQuinzena, quinzenaDe, net, esNum, clona, igual, llista, quants,
    deNom, textos, acumulatDe, compon, talla, publicable, fitxers, actiu, visibles, valida, revisa, canvis, CAMPS_ESTACIO,
  };
})(typeof window !== 'undefined' ? window : globalThis);
