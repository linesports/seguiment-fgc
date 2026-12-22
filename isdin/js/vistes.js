/* Vistes: cada funció rep la quinzena (M) i torna HTML.
   Les galeries que obre el visor es registren a galeries. Tots els textos surten de m.t(). */
(function () {
  window.creaVistes = function (m) {
    const { Q, ORDRE, fmt, dec, t } = m;
    const N = window.NUCLI;
    const galeries = {};

    const esc = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const n = (v, cls = '') => `<b class="xifra ${cls}" data-n="${v}">${fmt(v)}</b>`;
    const te = (clau, vars) => esc(t(clau, vars));

    /* ---------- peces compartides ---------- */

    function tira(a) {
      if (!a.mitjans.length) return '';
      galeries[a.id] = a.mitjans.map((x) => ({ ...x, peu: `${x.peu ? `${x.peu} · ` : ''}${a.titol} · ${a.quan}` }));
      // poques fotografies i prou apaïsades: omplen la fila d'un cantó a l'altre, totes a la mateixa alçada
      const suma = a.mitjans.reduce((t, x) => t + (x.amplada || 4) / (x.alcada || 3), 0);
      const justa = a.mitjans.length <= 4 && suma >= 2.6;
      return `<div class="tira${justa ? ' tira-justa' : ''}" tabindex="0" aria-label="Fotografies de ${esc(a.titol)}">${a.mitjans
        .map((x, i) => {
          const src = x.tipus === 'video' ? x.poster : x.src;
          return `<button type="button" class="tira-i${x.tipus === 'video' ? ' es-video' : ''}" data-gal="${a.id}" data-i="${i}" style="--r:${((x.amplada || 4) / (x.alcada || 3)).toFixed(3)}" aria-label="${esc(x.alt)}"><img src="${esc(src)}" alt="" loading="lazy" width="${x.amplada || ''}" height="${x.alcada || ''}">${x.tipus === 'video' ? `<span class="play" aria-hidden="true"></span><span class="tira-etq">${te('comu.video')}</span>` : ''}</button>`;
        })
        .join('')}</div>`;
    }

    /* Què s'hi trobarà en obrir l'acció: «6 fotografies i vídeo». */
    function pista(a) {
      if (!a.mitjans.length) return '';
      const nf = a.mitjans.filter((x) => x.tipus === 'imatge').length;
      if (!nf) return te('comu.video');
      return te(a.mitjans.length > nf ? 'nov.fotosVideo' : 'nov.fotos', { fotografies: m.quants(nf, 'fotografia') });
    }

    const ticks = (M) => `<span class="ticks" aria-hidden="true">${Q.map((_, i) => `<i class="${i === M ? 'ara' : i < M ? 'fet' : ''}"></i>`).join('')}</span>`;

    /* ---------- 01 · l'entrada ---------- */

    function obertura(M) {
      const q = Q[M];
      const fets = m.fets(m.deQuinzena(M));
      const p = m.portada(M);
      const titular = q.veu.titular || t('nov.titularBuit', { quinzena: q.nom });
      let dreta = '';
      if (p) {
        const amb = p.accio;
        dreta = `<figure class="ob-foto">
        <button type="button" class="ob-foto-b" data-gal="${amb.id}" data-i="${p.i}" aria-label="Obre les fotografies de ${esc(amb.titol)}">
          <img src="${esc(p.foto.src)}" alt="${esc(p.foto.alt)}" width="${p.foto.amplada || ''}" height="${p.foto.alcada || ''}" style="object-position:${p.x}% ${p.y}%" fetchpriority="high">
        </button>
        <figcaption><span><b>${esc(amb.on)}</b> · ${amb.quan}</span><button type="button" class="enllac" data-gal="${amb.id}" data-i="${p.i}">${pista(amb)}</button></figcaption>
      </figure>`;
      } else if (m.D.mapa && m.D.mapa.src) {
        dreta = `<img class="ob-corbes" src="${esc(m.D.mapa.src)}" alt="" aria-hidden="true">`;
      }
      return `<div class="ob ${p ? 'ob-amb-foto' : 'ob-sola'}">
      <div class="ob-text">
        <p class="ob-kicker"><span class="cap-n">01</span>${te('nov.titol')}</p>
        <h1 id="t-novetats">${esc(titular)}</h1>
        ${q.veu.text ? `<p class="veu ob-veu">${esc(q.veu.text)}</p>` : ''}
        <div class="ob-peu">
          <p class="ob-quan">${ticks(M)}<span>${te('nov.compte', { n: M + 1, total: Q.length })}</span>${q.veu.titular ? `<span>${q.nom}</span>` : ''}</p>
          ${fets.length ? `<dl class="fets">${fets.map((f) => `<div><dt>${esc(f[1])}</dt><dd>${n(f[0])}</dd></div>`).join('')}</dl>` : ''}
        </div>
      </div>
      ${dreta}
    </div>`;
    }

    /* ---------- 01 · l'entrada de marca (si la marca en té: js/hero.js) ----------
       La capa de text de l'entrada, en tres actes: la marca a totes les estacions (totes i iguals),
       la quinzena i les xifres. El titular de la quinzena no hi va: surt a sota, a capQuinzena(). */
    function heroi(M, h) {
      const q = Q[M];
      // «portal»: sota els logotips només hi va el període. El titular de la quinzena no hi surt (checkpoint
      // del 10/12: a la portada, sempre la data; el que ha passat ja ho expliquen les accions).
      if (h.tipus === 'portal') return `<p class="hp-quan">${esc(q.nom.charAt(0).toUpperCase() + q.nom.slice(1))}</p>`;
      const fets = m.fets(m.deQuinzena(M));
      const total = m.deQuinzena(M).length;
      const dos = (x) => String(x).padStart(2, '0');
      const compte = te('nov.compte', { n: M + 1, total: Q.length });
      return `<p class="hl-dalt"><span class="cap-n">01</span>${te('nov.titol')}<span class="hl-quan">${ticks(M)}<b>${compte}</b>${q.nom}</span></p>
      <div class="hl-acte hl-a1">
        <p class="hl-lema">${esc(h.lema)}</p>
        <ul class="hl-estacions">${ORDRE.map((k) => `<li>${esc(m.nomEst(k))}</li>`).join('')}</ul>
      </div>
      <div class="hl-acte hl-a2" aria-hidden="true">
        <p class="hl-num"><b>${dos(M + 1)}</b><span>/ ${dos(Q.length)}</span></p>
        <p class="veu">${compte}, ${q.nom}</p>
      </div>
      <div class="hl-acte hl-a3">
        ${fets.length ? `<dl class="fets">${fets.map((f) => `<div><dt>${esc(f[1])}</dt><dd>${n(f[0])}</dd></div>`).join('')}</dl>` : ''}
        ${total ? `<button type="button" class="enllac" data-llista>${te('nov.llista')}</button>` : ''}
      </div>`;
    }

    /* Sota l'entrada de marca: el titular i l'entradeta de la quinzena, que obren la llista d'accions. */
    function capQuinzena(M, h) {
      const q = Q[M];
      // «portal»: la línia de la quinzena ja és a l'entrada; aquí només hi va el títol de l'apartat
      if (h && h.tipus === 'portal') {
        const num = String((h.ordre || ['novetats']).indexOf('novetats') + 1).padStart(2, '0');
        return `<p class="cap-n">${num}</p><h1 id="t-novetats">${esc(h.titol)}</h1>`;
      }
      const titular = q.veu.titular || t('nov.titularBuit', { quinzena: q.nom });
      return `<p class="nov-cap-quan">${te('nov.compte', { n: M + 1, total: Q.length })}${q.veu.titular ? ` · ${q.nom}` : ''}</p>
      <h1 id="t-novetats">${esc(titular)}</h1>
      ${q.veu.text ? `<p class="veu nov-veu">${esc(q.veu.text)}</p>` : ''}`;
    }

    /* ---------- 01 · les accions, agrupades per estació ---------- */

    /* El títol, el tipus i la xifra es veuen sempre; el text i les fotografies, en obrir-la.
       Una acció de diverses estacions surt a cadascuna: només la primera porta l'id. */
    function accio(a, clau, oberta, vista, ambLloc, senseTira) {
      const cos = `c-${clau}-${a.id}`;
      // dins de Comunicació les captures ja són al carrusel: la fila només diu quantes n'hi ha
      if (senseTira && a.mitjans.length) a = { ...a, mitjans: [], _n: a.mitjans.length };
      const mes = a.estacions.length > 1 && !ambLloc ? ` · ${esc(a.on)}` : '';
      return `<li class="accio${oberta ? ' oberta' : ''}${a.valor ? '' : ' sense-val'}"${vista ? '' : ` id="a-${a.id}"`} data-a="${a.id}">
        <h4><button type="button" class="a-cap" aria-expanded="${oberta}" aria-controls="${cos}">
          <span class="etq a-tipus">${esc(a.tip.nom)}${ambLloc ? `<i class="a-lloc">${esc(a.on)}</i>` : ''}</span>
          <span class="a-titol">${esc(a.titol)}</span>
          <span class="a-pista">${a._n ? esc(m.quants(a._n, 'historia')) : pista(a)}</span>
          <span class="a-val">${a.valor ? `<b>${fmt(a.valor)}</b> ${esc(a.tip.unitat)}` : ''}</span>
          <span class="a-mes" aria-hidden="true"></span>
        </button></h4>
        <div class="a-cos" id="${cos}"><div><div class="a-dins">
          <p class="a-quan">${a.quan}${mes}</p>
          ${a.text ? `<p class="a-text">${esc(a.text)}</p>` : ''}
          ${metriques(a)}
          ${tira(a)}
        </div></div></div>
      </li>`;
    }

    /* Una activació, com en una agenda (checkpoint del 10/12): la data a l'esquerra; l'estació i el títol; a la dreta
       fins a quatre xifres. En obrir-la, el text i les fotografies (la tira es desplaça per dins si no hi caben).
       Les xifres són la de l'acció (valor, amb la unitat del tipus) i les del camp opcional metriques; si no n'hi ha
       cap, la dreta queda buida. Una xifra de metriques pot ser text («Tot el dia»): surt tal com s'ha escrit. */
    function agenda(a) {
      const d = a.data, f = a.fins && a.fins !== a.data ? a.fins : '';
      const MES = N.MES || [];
      if (!f) return `<b>${N.dia(d)}</b><span>${esc(MES[N.mes(d)])}</span>`;
      if (N.mes(d) === N.mes(f)) return `<b>${N.dia(d)}–${N.dia(f)}</b><span>${esc(MES[N.mes(d)])}</span>`;
      return `<b>${N.dia(d)}–${N.dia(f)}</b><span>${esc(MES[N.mes(d)])} – ${esc(MES[N.mes(f)])}</span>`;
    }
    function xifresAct(a) {
      const l = [];
      if (a.valor) l.push({ v: fmt(a.valor), nom: a.tip.unitat });
      (Array.isArray(a.metriques) ? a.metriques : []).forEach((x) => {
        if (!x || x.valor == null || String(x.valor).trim() === '') return;
        // un número es formata («41.300», «3,5»); un text surt com l'ha escrit el PM
        const num = typeof x.valor === 'number' && Number.isFinite(x.valor);
        const v = num ? (Number.isInteger(x.valor) ? fmt(x.valor) : dec(x.valor)) : String(x.valor).trim();
        l.push({ v, nom: [x.nom, x.unitat].filter(Boolean).join(' · '), text: !num && !/^[\d.,\s%+–-]+$/.test(v) });
      });
      return l.slice(0, 4);
    }
    function activacio(a, oberta) {
      const cos = `c-act-${a.id}`;
      const xs = xifresAct(a);
      return `<li class="accio act${oberta ? ' oberta' : ''}" id="a-${a.id}" data-a="${a.id}">
        <h4><button type="button" class="a-cap" aria-expanded="${oberta}" aria-controls="${cos}">
          <span class="act-quan">${agenda(a)}</span>
          <span class="act-t"><span class="etq act-on">${esc(a.on)}</span><span class="a-titol">${esc(a.titol)}</span></span>
          <span class="act-met">${xs.map((x) => `<span${x.text ? ' class="act-text"' : ''}><b>${esc(x.v)}</b>${x.nom ? `<small>${esc(x.nom)}</small>` : ''}</span>`).join('')}</span>
          <span class="a-mes" aria-hidden="true"></span>
        </button></h4>
        <div class="a-cos" id="${cos}"><div><div class="a-dins">
          ${a.text ? `<p class="a-text">${esc(a.text)}</p>` : ''}
          ${tira(a)}
        </div></div></div>
      </li>`;
    }

    /* L'informe de comunicació propi d'una acció (camp opcional metriques: [{ nom, valor, unitat }]),
       com les xifres de xarxes d'una activació. Fins a quatre; sense el camp no surt res. */
    function metriques(a) {
      const l = (Array.isArray(a.metriques) ? a.metriques : []).filter((x) => x && x.nom && Number.isFinite(+x.valor)).slice(0, 4);
      if (!l.length) return '';
      return `<dl class="a-met">${l.map((x) => `<div><dt>${esc(x.nom)}</dt><dd><b>${fmt(+x.valor)}</b>${x.unitat ? ` ${esc(x.unitat)}` : ''}</dd></div>`).join('')}</dl>`;
    }

    /* La capçalera de cada bloc és de l'estació: el seu relleu al fons i, sota el nom, les cotes de
       totes les estacions amb la seva encesa. Un lloc de fora d'estació no en porta; el bloc
       «a totes les estacions» porta el relleu del Pirineu i totes les cotes enceses. */
    function capGrup(g) {
      const e = m.EST[g.clau];
      const totes = g.clau === 'totes';
      const corbes = e ? e.corbes : totes && m.D.mapa ? m.D.mapa.src : '';
      const amb = ORDRE.filter((k) => Array.isArray(m.EST[k].cota) && m.EST[k].cota.length === 2);
      let cotes = '';
      if (amb.length && (totes || amb.includes(g.clau))) {
        const baix = Math.min(...amb.map((k) => m.EST[k].cota[0]));
        const dalt = Math.max(...amb.map((k) => m.EST[k].cota[1]));
        const pc = (v) => (((v - baix) / (dalt - baix || 1)) * 100).toFixed(1);
        const de = totes ? [baix, dalt] : e.cota;
        cotes = `<p class="grup-cota"><span class="cotes" aria-hidden="true">${amb.map((k) => `<i${totes || k === g.clau ? ' class="ara"' : ''} style="--a:${pc(m.EST[k].cota[0])}%;--b:${pc(m.EST[k].cota[1])}%"></i>`).join('')}</span><span>${fmt(de[0])}–${fmt(de[1])} m</span></p>`;
      }
      return `${corbes ? `<img class="grup-corbes" src="${esc(corbes)}" alt="" loading="lazy">` : ''}
        <header class="grup-cap">
          ${g.meta ? `<p class="etq grup-on">${esc(g.meta)}</p>` : ''}
          <h3 id="g-${g.clau}">${esc(g.nom)}</h3>
          ${cotes}
          <p class="grup-n">${esc(m.quants(g.accions.length, 'accio'))}</p>
        </header>`;
    }

    /* Accions en dos desplegables, sense separar per estacions: activacions i comunicació. El PM en pot
       amagar un a cada quinzena (quinzena.amaga); un bloc buit no surt. */
    /* Comunicació: les captures de les històries (9:16) en un carrusel de la mateixa alçada, agrupades
       per publicació i en ordre de data, i a la dreta les xifres, que surten de les accions (cap total a mà).
       El carrusel només ocupa l'amplada que necessita: amb dues històries, les xifres omplen la resta de
       la fila; amb quinze, el carrusel arriba al seu màxim i les xifres s'apilen en una columna. */
    /* El dia d'una història: el de la captura (mitjà.data, opcional) o, si no en té, el de la publicació. */
    const diaDe = (x, a) => (N.esData(x.data) ? x.data : a.data);
    function histories(M, acc) {
      const amb = acc.filter((a) => a.mitjans.length);
      if (!amb.length) return '';
      const gal = `com-${M}`;
      galeries[gal] = [];
      const grups = amb.map((a) => {
        const cards = a.mitjans.map((x) => {
          const i = galeries[gal].push({ ...x, alt: x.alt || `${a.titol} · ${m.curta(diaDe(x, a))}`, peu: `${a.titol} · ${m.curta(diaDe(x, a))}` }) - 1;
          const src = x.tipus === 'video' ? x.poster : x.src;
          return `<button type="button" class="com-h${x.tipus === 'video' ? ' es-video' : ''}" data-gal="${gal}" data-i="${i}" data-dia="${esc(diaDe(x, a))}" style="--r:${((x.amplada || 9) / (x.alcada || 16)).toFixed(3)}" aria-label="${esc(x.alt || `${a.titol} · ${m.curta(diaDe(x, a))}`)}"><img src="${esc(src)}" alt="" loading="lazy" width="${x.amplada || ''}" height="${x.alcada || ''}">${x.tipus === 'video' ? '<span class="play" aria-hidden="true"></span>' : ''}</button>`;
        }).join('');
        return `<div class="com-grup" data-a="${esc(a.id)}" data-dia="${esc(a.data)}"><p class="com-grup-cap"><span>${esc(m.curta(a.data))}</span> ${esc(a.titol)}</p><div class="com-cards">${cards}</div></div>`;
      }).join('');
      const nH = galeries[gal].length;
      return `<div class="com" style="--nh:${nH}">
        <div class="com-tira">
          <div class="com-pista" tabindex="0" aria-label="${esc(m.quants(nH, 'historia'))}">${grups}</div>
          <div class="com-nav" hidden>
            <button type="button" class="com-pas ant" data-com="-1" aria-label="${te('nov.comAnt')}"><span></span></button>
            <button type="button" class="com-pas" data-com="1" aria-label="${te('nov.comSeg')}"><span></span></button>
            <span class="com-on" aria-live="polite"></span>
          </div>
        </div>
        <aside class="com-dades">
          <p class="com-total"><b>${fmt(nH)}</b><span>${esc(m.paraula(nH, 'historia'))}</span></p>
          ${minicalendari(M, amb)}
        </aside>
      </div>`;
    }

    /* Els dies de la quinzena que hi ha a les dades (Q[M].inici – fi), en setmanes de dilluns a diumenge.
       Un dia amb històries s'encén i porta un punt per història (fins a cinc; més, en xifra). El dia és el
       de cada captura (o el de la publicació, si la captura no en porta). En clicar-lo, el carrusel va a la
       primera història d'aquell dia. */
    function minicalendari(M, amb) {
      const q = Q[M];
      if (!N.esData(q.inici) || !N.esData(q.fi)) return '';
      const perDia = new Map();
      // un punt per captura, el dia de la captura: sis captures són sis punts, encara que siguin d'una sola publicació
      amb.forEach((a) => a.mitjans.forEach((x) => {
        const dia = diaDe(x, a);
        const d = perDia.get(dia) || { n: 0, titols: [] };
        d.n += 1;
        if (!d.titols.includes(a.titol)) d.titols.push(a.titol);
        perDia.set(dia, d);
      }));
      const dies = [];
      for (let t = Date.parse(q.inici + 'T12:00:00Z'); t <= Date.parse(q.fi + 'T12:00:00Z'); t += 864e5) dies.push(new Date(t).toISOString().slice(0, 10));
      if (dies.length > 62) return '';
      const setm = (iso) => (new Date(iso + 'T12:00:00Z').getUTCDay() + 6) % 7;
      const buits = setm(dies[0]);
      const SET = ['dl', 'dt', 'dc', 'dj', 'dv', 'ds', 'dg'];
      const cel = dies.map((iso) => {
        const d = perDia.get(iso);
        const num = +iso.slice(8);
        if (!d) return `<span class="cal-d${setm(iso) > 4 ? ' cal-fs' : ''}">${num}</span>`;
        const punts = d.n > 5 ? `<i class="cal-x">${d.n}</i>` : '<i></i>'.repeat(d.n);
        return `<button type="button" class="cal-d cal-amb" data-com-dia="${iso}" title="${esc(`${m.curta(iso)} · ${m.quants(d.n, 'historia')} · ${d.titols.join(' · ')}`)}"><span>${num}</span><span class="cal-p" aria-hidden="true">${punts}</span></button>`;
      });
      return `<figure class="cal" aria-label="${te('nov.comCal')}">
        <figcaption class="cal-t">${te('nov.comCal')} · ${esc(q.nom)}</figcaption>
        <div class="cal-g">${SET.map((s) => `<span class="cal-s">${s}</span>`).join('')}${'<span></span>'.repeat(buits)}${cel.join('')}</div>
      </figure>`;
    }

    const BLOCS = [['activacio', 'nov.activacions'], ['comunicacio', 'nov.comunicacio']];
    const blocDe = (a) => (a.tip.bloc === 'comunicacio' || a.tip.bloc === 'activacio' ? a.tip.bloc : a.comuna ? 'comunicacio' : 'activacio');
    function blocs(M, obertes, oberts, tancades) {
      const l = m.deQuinzena(M);
      const amaga = Array.isArray(Q[M].amaga) ? Q[M].amaga : [];
      const unics = (x) => [...new Set(x)];
      const h = BLOCS.filter(([k]) => !amaga.includes(k)).map(([k, clau]) => {
        // Comunicació només ensenya captures: hi compten les publicacions que en porten
        const acc = l.filter((a) => blocDe(a) === k && (k !== 'comunicacio' || a.mitjans.length));
        if (!acc.length) return '';
        const obert = oberts.has(k);
        const on = k === 'activacio' ? [...ORDRE.filter((e) => acc.some((a) => a.estacions.includes(e))).map(m.nomEst), ...unics(acc.filter((a) => !a.estacions.length).map((a) => a.on))] : unics(acc.map((a) => a.tip.nom));
        // A la capçalera, sense sumatoris (checkpoint del 10/12): cada activació ja diu les seves xifres.
        // Comunicació compta històries (les captures), no publicacions.
        const com = k === 'comunicacio';
        const nH = acc.reduce((x, a) => x + a.mitjans.length, 0);
        const resum = com ? `<b>${esc(m.quants(nH, 'historia'))}</b>${te('nov.comCanal')}` : `<b>${esc(m.quants(acc.length, 'accio'))}</b>${esc(on.join(' · '))}`;
        // Una sola activació surt oberta (si no l'han tancat); amb més d'una, totes tancades.
        const sola = acc.length === 1;
        const oberta = (a) => obertes.has(a.id) || (sola && !(tancades && tancades.has(a.id)));
        return `<section class="bloc-acc${obert ? ' obert' : ''}" data-bloc="${k}">
        <h3 class="bloc-h"><button type="button" class="bloc-cap" aria-expanded="${obert}" aria-controls="b-${k}">
          <span class="bloc-nom">${te(clau)}</span>
          <span class="bloc-resum">${resum}</span>
          <span class="bloc-mes" aria-hidden="true"></span>
        </button></h3>
        <div class="bloc-cos" id="b-${k}"><div>${com ? histories(M, acc) : `<ol class="accions">${acc.map((a) => activacio(a, oberta(a))).join('')}</ol>`}</div></div>
      </section>`;
      }).join('');
      return h ? `<div class="blocs">${h}</div>` : '';
    }

    function novetats(M, obertes, cfg, oberts, tancades) {
      if (cfg && cfg.blocs && m.deQuinzena(M).length) return blocs(M, obertes, oberts || new Set(), tancades);
      const { grups, sense, total } = m.grups(M);
      if (!total) return `<p class="buit">${te('nov.buit')}</p>`;
      const vistes = new Set();
      let h = grups.map((g) => `<section class="grup${m.EST[g.clau] ? ' grup-estacio' : ''}" data-grup="${g.clau}" aria-labelledby="g-${g.clau}">
        ${capGrup(g)}
        <ol class="accions">${g.accions.map((a) => { const v = vistes.has(a.id); vistes.add(a.id); return accio(a, g.clau, obertes.has(a.id), v); }).join('')}</ol>
      </section>`).join('');
      if (sense.length && !m.unica) {
        const suports = sense.reduce((x, k) => x + m.nSuports(M, k), 0);
        h += `<p class="nota grup-sense">${te('nov.sense', { estacions: N.llista(sense.map(m.nomEst)), suports: m.quants(suports, 'suport') })}</p>`;
      }
      return h;
    }

    /* ---------- 02 · on es veu la marca ---------- */

    function presencia(M, s) {
      if (s === 'totes') {
        const f = m.formats(M, s);
        const np = m.punts(M, s).length;
        const total = m.nSuports(M, s);
        const etq = m.etiquetes();
        // La rodona de cada estació creix amb els seus suports, respecte de l'estació que en té més:
        // així la diferència es veu igual amb 124 suports que amb 17.
        const mesSuports = Math.max(1, ...ORDRE.map((k) => m.nSuports(M, k)));
        // «a n estacions»: només les que tenen algun suport (una estació acabada d'afegir encara no en té cap)
        const ambSuports = ORDRE.filter((k) => m.nSuports(M, k) > 0).length || ORDRE.length;
        return `<div class="mapa-bloc">
        <div class="mapa" data-rev>
          ${m.D.mapa && m.D.mapa.src ? `<img class="mapa-corbes" src="${esc(m.D.mapa.src)}" alt="" loading="lazy">` : ''}
          ${ORDRE.map((k) => {
            const p = m.posicio(k);
            const ns = m.nSuports(M, k);
            return `<button type="button" class="punt" data-etq="${etq[k]}" data-tria="${k}" style="left:${p.x.toFixed(2)}%;top:${p.y.toFixed(2)}%;--mida:${(10 + 36 * Math.sqrt(ns / mesSuports)).toFixed(1)}px"><i></i><span><b>${esc(m.nomEst(k))}</b>${m.quants(ns, 'suport')}</span></button>`;
          }).join('')}
        </div>
        <div class="mapa-resum">
          <p class="mapa-total">${n(total)}<span>${te('on.total', { suports: m.paraula(total, 'suport'), n: ambSuports })}</span></p>
          <ul class="formats">${f.map((x) => `<li><b>${fmt(x.n)}</b>${esc(x.nom)}</li>`).join('')}${np ? `<li class="mapa-punts"><b>${np}</b>${te(np === 1 ? 'on.puntsUn' : 'on.puntsMolts')}</li>` : ''}</ul>
        </div>
      </div>`;
      }
      const e = m.EST[s];
      const sup = m.suports(M, s);
      const total = m.nSuports(M, s);
      // una casella per fotografia, suport a suport; el visor les té totes, en el mateix ordre
      const gal = [];
      const caselles = [];
      m.ambFotos(M, s).forEach(({ x, fotos }) => {
        const nom = `${x.quantitat} ${m.format(x)}`;
        fotos.forEach((f, k) => {
          caselles.push({ x, f, i: gal.length, nom, primera: k === 0 });
          gal.push({ ...f, tipus: 'imatge', peu: [`${nom} · ${x.ubicacio}`, f.peu, m.nomEst(s)].filter(Boolean).join(' · ') });
        });
      });
      if (gal.length) galeries['on-' + s] = gal;
      return `<div class="estacio${gal.length ? ' amb-fotos' : ''}">
      <div class="estacio-fitxa">
        <p class="etq">${esc(e.comarca)} · ${fmt(e.cota[0])}–${fmt(e.cota[1])} m</p>
        <h3>${esc(e.nom)}</h3>
        <p class="estacio-total">${n(total)}<span>${te('on.estacioTotal', { suports: m.paraula(total, 'suport'), emplacaments: m.quants(sup.length, 'emplacament') })}</span></p>
        <ul class="emplacaments">${sup.map((x) => `<li><b>${x.quantitat}</b><span>${esc(m.format(x))}</span><i>${esc(x.ubicacio)}</i></li>`).join('')}
          ${m.punts(M, s).map((pv) => `<li class="carta"><b></b><span>${te('on.puntFitxa')}</span><i>${esc(pv.nom)}</i></li>`).join('')}</ul>
      </div>
      <div class="estacio-vista">
        ${e.corbes ? `<img class="estacio-corbes" src="${esc(e.corbes)}" alt="" loading="lazy">` : ''}
        ${caselles.length
          ? quadre(caselles, s)
          : e.corbes ? `<p class="estacio-peu">${te('on.estacioPeu', { estacio: e.nom })}</p>` : ''}
      </div>
    </div>`;
    }

    /* Les fotografies dels suports d'una estació en un quadre: una casella per fotografia. Una sola ocupa tot el
       quadre. Si n'hi ha diverses, tantes columnes com l'arrel quadrada, arrodonida amunt, i les files repartides
       sense forats: les primeres files tenen menys fotografies, i per tant més grans. Més de MAX_QUADRE no hi caben
       bé: hi entra la primera de cada suport i després les altres, i l'última casella diu «+N» (al visor hi són
       totes). En passar el ratolí per una casella, la seva fila i ella creixen una mica i les altres s'aprimen
       (js/app.js, obreQuadre). */
    const MAX_QUADRE = 16;
    function quadre(totes, s) {
      let cs = totes;
      if (totes.length > MAX_QUADRE) {
        const tria = new Set(totes.filter((c) => c.primera).slice(0, MAX_QUADRE));
        for (const c of totes) { if (tria.size >= MAX_QUADRE) break; tria.add(c); }
        cs = totes.filter((c) => tria.has(c));
      }
      const resta = totes.length - cs.length;
      const n = cs.length;
      const cols = Math.ceil(Math.sqrt(n));
      const files = Math.ceil(n / cols);
      const base = Math.floor(n / files), mes = n % files;
      const perFila = Array.from({ length: files }, (_, k) => base + (k >= files - mes ? 1 : 0));
      const r = (f) => (f.amplada || 4) / (f.alcada || 3);
      const ra = n === 1 ? Math.min(1.6, Math.max(0.75, r(cs[0].f))) : Math.min(1.5, Math.max(0.75, cols / files));
      const fig = (c, darrera) => `<figure><button type="button" data-gal="on-${s}" data-i="${c.i}" aria-label="${esc(`${c.nom}, ${c.x.ubicacio}. ${c.f.alt || ''}`)}"><img src="${esc(c.f.src)}" alt="" loading="lazy" width="${c.f.amplada || ''}" height="${c.f.alcada || ''}"></button>${
        darrera && resta ? `<span class="q-mes">+${resta}</span>` : ''}<figcaption><b>${esc(c.nom)}</b>${esc(c.x.ubicacio)}</figcaption></figure>`;
      let h = '', k = 0;
      perFila.forEach((q) => {
        h += `<div class="q-fila">${cs.slice(k, k + q).map((c, j) => fig(c, k + j === n - 1)).join('')}</div>`;
        k += q;
      });
      return `<div class="quadre" style="--ra:${ra.toFixed(4)}" data-cols="${cols}" data-files="${files}">${h}</div>`;
    }

    /* ---------- 03 · les estacions ---------- */

    /* Una fila per estació amb les dades de la quinzena. Torna '' si no n'hi ha cap. */
    /* Amb la captura diària (e.viu), «dies oberts» compta fins al darrer dia del període amb parte (finsViu) i «km» i
       «pistes» són els del darrer parte (diaViu): les etiquetes diuen aquests dies, no el final del període. */
    const diaViu = (files) => files.map((e) => (e.viu ? e.viu.dia : '')).sort().pop() || null;
    const finsViu = (files) => files.map((e) => (e.viu && e.viu.de ? e.viu.fins : '')).sort().pop() || null;
    const rang = (a, b) => (a === b ? m.curta(a) : N.curtQuinzena({ inici: a, fi: b }));
    /* Vall de Núria: es diu si el Cremallera funciona (la marca hi té suports). Va a la casella dels km: sense
       pistes obertes hi surt en lloc del guió; amb km oberts, a sota. «dv» és el dia de l'etiqueta. */
    const cremallera = (e, dv) => (e.viu && e.viu.cremallera != null
      ? `<span class="tv-nota" data-obert="${e.viu.cremallera ? 'si' : 'no'}">${te(e.viu.cremallera ? 'est.cremalleraObert' : 'est.cremalleraTancat')}${e.viu.dia !== dv ? ` · ${esc(m.curta(e.viu.dia))}` : ''}</span>` : '');

    function estacions(M, cfg) {
      const { files, camps } = m.taulaEstacions(M);
      if (!camps.length) return '';
      if (cfg && cfg.estacions === 'columnes') return columnes(M, files, camps);
      const hi = (c) => camps.includes(c);
      const v = (x, f = (y) => y) => (x == null ? '—' : f(x));
      const de = (total) => (total == null ? '' : `<small>${te('est.de', { total: dec(total) })}</small>`);
      const dv = diaViu(files);
      const df = finsViu(files);
      const q = `<small>${te('est.subQuinzena', { periode: df ? rang(Q[M].inici, df) : Q[M].curt })}</small>`;
      const d = `<small>${te('est.subDia', { data: m.curta(dv || Q[M].fi) })}</small>`;
      const ac = `<small>${te('est.subAcumulat', { data: m.curta(Q[M].fi) })}</small>`;
      return `<table class="taula">
        <thead><tr><th>${te('est.colEstacio')}</th>
          ${hi('dies') ? `<th class="d">${te('est.colDies')}${q}</th>` : ''}
          ${hi('visites') ? `<th class="d">${te('est.colVisites')}${ac}</th>` : ''}
          ${hi('km') ? `<th class="d">${te('est.colKm')}${d}</th>` : ''}
          ${hi('pistes') ? `<th class="d">${te('est.colPistes')}${d}</th>` : ''}
        </tr></thead>
        <tbody>${files
          .map((e) => `<tr>
            <th scope="row">${esc(e.nom)}<small>${esc(e.comarca)}</small></th>
            ${hi('dies') ? `<td class="d">${v(e.dies)}</td>` : ''}
            ${hi('visites') ? `<td class="d">${v(e.visites, fmt)}</td>` : ''}
            ${hi('km') ? `<td class="d">${e.km == null && cremallera(e, dv) ? '' : v(e.km, dec)}${e.km == null ? '' : de(e.kmTotal)}${cremallera(e, dv)}</td>` : ''}
            ${hi('pistes') ? `<td class="d">${v(e.pistes)}${e.pistes == null ? '' : de(e.pistesTotal)}</td>` : ''}
          </tr>`)
          .join('')}</tbody>
      </table>`;
    }

    /* Les estacions en columnes (una per estació) i les dades en files. En passar-hi el ratolí, la
       columna s'encén: el relleu de l'estació, quina part del domini tenia oberta i quants suports hi té
       la marca, amb un enllaç a «On es veu la marca» d'aquella estació. La fila també s'encén i les seves
       barres comparen les sis estacions. */
    function columnes(M, files, camps) {
      const q = Q[M];
      const diesQ = N.esData(q.inici) && N.esData(q.fi) ? Math.round((Date.parse(q.fi) - Date.parse(q.inici)) / 864e5) + 1 : null;
      const totalVisites = files.reduce((x, e) => x + (e.visites || 0), 0);
      const mesVisites = Math.max(1, ...files.map((e) => e.visites || 0));
      const pc = (x) => `${Math.round(x * 100)} %`;
      const dv = diaViu(files);
      const df = finsViu(files);
      const subDia = te('est.subDia', { data: m.curta(dv || q.fi) });
      // una estació sense el parte del dia de l'etiqueta: al costat de la xifra es diu de quin dia és
      const altre = (e) => (e.viu && e.viu.dia !== dv ? `el ${m.curta(e.viu.dia)}` : '');
      const FILES = [
        ['visites', te('est.colVisites'), te('est.subAcumulat', { data: m.curta(q.fi) }), (e) => e.visites == null ? null : { v: fmt(e.visites), p: e.visites / mesVisites, de: '', mes: totalVisites ? `${pc(e.visites / totalVisites)} de les visites` : '' }],
        ['dies', te('est.colDies'), te('est.subQuinzena', { periode: df ? rang(q.inici, df) : q.curt }), (e) => {
          if (e.dies == null) return null;
          const n = e.viu && e.viu.de ? e.viu.de : diesQ; // amb captura, sobre els dies que tenen parte
          return { v: fmt(e.dies), p: n ? e.dies / n : 0, de: n ? `de ${n}` : '', mes: '' };
        }],
        ['km', te('est.colKm'), subDia, (e) => e.km == null ? null : { v: dec(e.km), p: e.kmTotal ? e.km / e.kmTotal : 0, de: altre(e) || (e.kmTotal ? `de ${dec(e.kmTotal)}` : ''), mes: e.kmTotal ? `${pc(e.km / e.kmTotal)} del domini` : '' }],
        ['pistes', te('est.colPistes'), subDia, (e) => e.pistes == null ? null : { v: fmt(e.pistes), p: e.pistesTotal ? e.pistes / e.pistesTotal : 0, de: altre(e) || (e.pistesTotal ? `de ${e.pistesTotal}` : ''), mes: '' }],
      ].filter(([c]) => camps.includes(c));
      const fila = (i) => `grid-row:${i + 2}`;
      return `<div class="tv" style="--n:${files.length};--files:${FILES.length}">
        <div class="tv-etqs" aria-hidden="true">${FILES.map(([c, nom, sub], i) => `<p class="tv-etq" data-f="${c}" style="${fila(i)}">${nom}<small>${sub}</small></p>`).join('')}</div>
        ${files.map((e) => {
          const est = m.EST[e.k] || {};
          const ns = m.nSuports(M, e.k);
          return `<section class="tv-col" aria-labelledby="tv-${e.k}">
          <header class="tv-cap">
            ${est.corbes ? `<img class="tv-corbes" src="${esc(est.corbes)}" alt="" loading="lazy">` : ''}
            ${est.logo ? `<h3 id="tv-${e.k}" class="tv-logo"><img src="${esc(est.logo)}" alt="${esc(e.nom)}" loading="lazy"></h3>` : `<h3 id="tv-${e.k}">${esc(e.nom)}</h3>`}
            <p>${esc(e.comarca || '')}${Array.isArray(est.cota) ? ` · <span class="nw">${fmt(est.cota[0])}–${fmt(est.cota[1])}&nbsp;m</span>` : ''}</p>
          </header>
          <dl class="tv-dades">${FILES.map(([c, nom], i) => {
            const d = FILES[i][3](e);
            const nota = c === 'km' ? cremallera(e, dv) : '';
            return `<div class="tv-c" data-f="${c}" style="grid-row:${i + 1}"><dt>${nom}</dt><dd>${d ? `<b>${d.v}</b>${d.de ? `<small>${esc(d.de)}</small>` : ''}<span class="tv-barra" style="--p:${Math.min(1, d.p).toFixed(3)}"><i></i></span>${d.mes ? `<em title="${esc(d.mes)}">${esc(d.mes.split(' ')[0])} %</em>` : ''}${nota}` : nota || '<b class="tv-buit">—</b>'}</dd></div>`;
          }).join('')}</dl>
          <p class="tv-peu">${ns ? `<button type="button" class="enllac tv-on" data-tria="${e.k}" data-presencia title="On es veu la marca a ${esc(e.nom)}">${esc(m.quants(ns, 'suport'))}</button>` : ''}</p>
        </section>`;
        }).join('')}
      </div>`;
    }

    return { obertura, heroi, capQuinzena, novetats, presencia, estacions, galeries };
  };
})();
