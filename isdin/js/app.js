/* Aplicació: estat, accions que es despleguen, selector d'estació, visor i moviment.
   La web llegeix window.DADES (la versió publicada). Oberta amb ?vista-previa des de l'editor,
   rep l'esborrany per missatge i es torna a pintar; no hi ha cap altra manera de canviar de data. */
(function () {
  const N = window.NUCLI;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const previa = new URLSearchParams(location.search).has('vista-previa');
  // «lectura»: la vista ràpida d'una versió publicada, des de «Publicar». Només es mira: res no porta a l'editor.
  const lectura = previa && new URLSearchParams(location.search).has('lectura');
  const quiet = previa || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let m = null; // model
  let v = null; // vistes
  const estat = {
    M: 0,
    on: 'totes', // estació triada a «On es veu la marca»
    obertes: new Set(), // accions desplegades
    tancades: new Set(), // accions que surten obertes de sèrie (una activació sola) i que s'han tancat
    blocs: new Set(), // desplegables d'activacions i comunicació oberts
    publicada: null,
  };

  /** El disseny propi de la marca (js/hero.js): entrada, ordre dels apartats i com es pinten. */
  const disseny = () => (window.HERO && m ? window.HERO.de(m.D.marca.id) : null);

  const PINTA = {
    nov: () => v.novetats(estat.M, estat.obertes, disseny(), estat.blocs, estat.tancades),
    on: () => v.presencia(estat.M, estat.on),
    est: () => v.estacions(estat.M, disseny()),
  };

  /* L'ordre dels apartats. Per defecte: 01 la quinzena (amb l'entrada a dalt), 02 on es veu, 03 estacions.
     Una marca pot demanar-ne un altre (disseny().ordre): si el primer apartat no és el de la quinzena,
     l'entrada surt del seu apartat i va amb el primer dins de .hp-porta, que és el que l'entrada «portal»
     deixa veure a través de la X. Els números del menú i de cada apartat segueixen l'ordre. */
  function disposa(h) {
    const main = $('main');
    const ob = $('#obertura');
    const sec = { novetats: $('#novetats'), presencia: $('#presencia'), estacions: $('#estacions') };
    const ordre = h && Array.isArray(h.ordre) && h.ordre.length === 3 ? h.ordre : ['novetats', 'presencia', 'estacions'];
    const primer = ordre.find((k) => !sec[k].hidden);
    let porta = $('.hp-porta');
    if (primer && primer !== 'novetats') {
      if (!porta) { porta = document.createElement('div'); porta.className = 'hp-porta'; }
      main.prepend(porta);
      if (ob.parentElement !== porta || ob.nextElementSibling !== sec[primer]) porta.append(ob, sec[primer]);
      ordre.filter((k) => k !== primer).forEach((k) => main.append(sec[k]));
    } else {
      if (porta) { porta.after(...[...porta.children].filter((x) => x.tagName === 'SECTION')); porta.remove(); }
      if (sec.novetats.firstElementChild !== ob) sec.novetats.prepend(ob);
      ordre.forEach((k) => main.append(sec[k]));
    }
    const nav = $('.index');
    // els números compten només els apartats que surten: si no hi ha dades d'estacions, el primer continua sent l'01
    let vistos = 0;
    ordre.forEach((k) => {
      const n = String(sec[k].hidden ? 0 : ++vistos).padStart(2, '0');
      const a = $(`a[href="#${k}"]`, nav);
      if (a) { nav.append(a); $('b', a).textContent = n; }
      const cap = $(`#${k} > .cx > .cap .cap-n`);
      if (cap) cap.textContent = n;
    });
  }

  /* El dia que s'ha publicat aquesta versió («Actualitzat el»). El posa l'editor en publicar (window.DADES_QUAN,
     a js/dades.js): ningú no l'ha d'escriure. A la vista prèvia de l'editor és avui, que és el que hi sortirà si
     es publica ara. Les versions publicades abans del 16/12 no el porten: fan servir el dia previst del calendari. */
  const diaMadrid = (d) => { try { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(d); } catch { return d.toISOString().slice(0, 10); } };
  function diaPublicat(q) {
    if (previa) return diaMadrid(new Date());
    const d = typeof window.DADES_QUAN === 'string' ? new Date(window.DADES_QUAN) : null;
    if (d && !Number.isNaN(d.getTime())) return diaMadrid(d);
    return q && N.esData(q.publicada) ? q.publicada : '';
  }

  /* ---------- dades ---------- */
  function estructura(D) {
    const llistes = ['quinzenes', 'ordre', 'tipus', 'fets', 'formats', 'accions', 'suports', 'punts'];
    return D && D.marca && D.temporada && D.estacions && llistes.every((k) => Array.isArray(D[k])) && D.quinzenes.length && D.ordre.length;
  }
  function carrega(D) {
    if (!estructura(D)) return false;
    m = window.creaModel(D);
    v = window.creaVistes(m);
    estat.M = m.M;
    if (estat.publicada !== D.publicada) { estat.obertes.clear(); estat.tancades.clear(); }
    estat.publicada = D.publicada;
    if (m.unica) estat.on = m.ORDRE[0];
    else if (estat.on !== 'totes' && !m.ORDRE.includes(estat.on)) estat.on = 'totes';
    return true;
  }

  /* ---------- xifres que compten ---------- */
  const abans = new Map();
  function compta(arrel, clau) {
    $$('[data-n]', arrel).forEach((el, i) => {
      const fi = +el.dataset.n;
      const id = clau + ':' + i;
      const ini = abans.has(id) ? abans.get(id) : 0;
      abans.set(id, fi);
      if (quiet || ini === fi) return;
      const t0 = performance.now();
      const dur = 700;
      const pas = (t) => {
        const p = Math.min(1, (t - t0) / dur);
        const e = 1 - Math.pow(1 - p, 4);
        el.textContent = m.fmt(ini + (fi - ini) * e);
        if (p < 1) requestAnimationFrame(pas);
      };
      requestAnimationFrame(pas);
    });
  }

  /* ---------- textos fixos, marca i colors ---------- */
  function fixos() {
    const D = m.D;
    const vars = { temporada: D.temporada.nom, any: (diaPublicat(m.Q[estat.M]) || new Date().toISOString()).slice(0, 4) };
    $$('[data-t]').forEach((el) => { el.textContent = m.t(el.dataset.t, vars); });
    $$('[data-t-etiqueta]').forEach((el) => el.setAttribute('aria-label', m.t(el.dataset.tEtiqueta, vars))); // botons amb icona
    const c = D.marca.colors || {};
    const arrel = document.documentElement.style;
    [['--marca', c.fosc], ['--marca-t', c.foscText], ['--marca-clar', c.clar], ['--marca-clar-t', c.clarText]]
      .forEach(([k, val]) => (val ? arrel.setProperty(k, val) : arrel.removeProperty(k)));
    // Opcional: la marca també pot donar el to dels tres fons (colors.tema), amb la forma
    // { torrat | neu | paper: { bg, fg, fg2, fg3, lin } }. Sense, queden els de l'estil.
    const valid = (x) => typeof x === 'string' && /^[#(),.%\w\s-]+$/.test(x);
    let css = '';
    ['torrat', 'neu', 'paper'].forEach((z) => {
      const v = (c.tema || {})[z] || {};
      if (valid(v.bg)) arrel.setProperty(`--${z}`, v.bg); else arrel.removeProperty(`--${z}`);
      const d = ['fg', 'fg2', 'fg3', 'lin'].filter((k) => valid(v[k])).map((k) => `--${k}:${v[k]}`).join(';');
      if (d) css += `[data-fons="${z}"]{${d}}`;
    });
    let tema = document.getElementById('tema-marca');
    if (css && !tema) { tema = document.createElement('style'); tema.id = 'tema-marca'; document.head.append(tema); }
    if (tema) tema.textContent = css;
    const logo = D.marca.logo || {};
    [['#logo-fosc', logo.sobreFosc || logo.sobreClar, D.marca.nom], ['#logo-clar', logo.sobreClar || logo.sobreFosc, '']].forEach(([sel, src, alt]) => {
      const img = $(sel);
      img.hidden = !src;
      if (!src) return;
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      img.alt = alt;
      if (logo.amplada && logo.alcada) { img.width = logo.amplada; img.height = logo.alcada; }
    });
    $('#nom-marca').textContent = logo.sobreFosc || logo.sobreClar ? '' : D.marca.nom;
    $('#signatura').setAttribute('aria-label', `${D.marca.nom}, un seguiment de LINE`);
    // El contacte (marca.contacte: nom, rol i, opcional, correu). Amb correu, el nom l'obre (checkpoint del 10/12).
    const ct = D.marca.contacte || {};
    const correu = /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(String(ct.correu || '').trim()) ? String(ct.correu).trim() : '';
    $('#peu-nom').innerHTML = correu ? `<a href="mailto:${esc(correu)}">${esc(ct.nom || correu)}</a>` : esc(ct.nom || '');
    $('#peu-rol').textContent = ct.rol || '';
    $('#peu-correu').hidden = !correu;
    $('#peu-correu').innerHTML = correu ? `<a href="mailto:${esc(correu)}">${esc(correu)}</a>` : '';
    $('#mostra').hidden = !D.mostra;
  }

  /* ---------- pintar ---------- */
  function pinta(k, suau = true) {
    const el = document.getElementById(k);
    const posa = () => {
      el.innerHTML = PINTA[k]();
      el.classList.remove('surt');
      compta(el, k);
      observa(el);
      $$('.com', el).forEach(carrusel);
      if (k === 'on') formatsVisibles();
    };
    if (!suau || quiet) return posa();
    el.classList.add('surt');
    setTimeout(posa, 160);
  }

  /* La llista de formats de «Totes les estacions» fa la mateixa alçada a totes les marques. Si té més de
     sis files (n'hi ha amb onze), se'n veuen cinc, com a les que en tenen cinc, i la resta es llegeix desplaçant-la
     per dins. Un esvaïment a baix avisa que n'hi ha més i desapareix en arribar al final. En una sola
     columna (pantalla estreta) es veu sencera. */
  /* El mateix per a la llista de suports de la fitxa d'una estació (checkpoint del 10/12: a EBRO La Molina en
     surten vint i la pàgina s'allargava massa): se'n veuen set i la resta es desplaça per dins. */
  const FORMATS_VISIBLES = 5;
  const EMPLACAMENTS_VISIBLES = 7;
  function retalla(ul, visibles) {
    if (!ul) return;
    ul.style.maxHeight = '';
    ul.classList.remove('desborda', 'al-final');
    ul.removeAttribute('tabindex');
    ul.onscroll = null;
    const files = ul.children;
    if (files.length <= visibles + 1 || matchMedia('(max-width: 900px)').matches) return;
    const alt = files[visibles - 1].getBoundingClientRect().bottom - ul.getBoundingClientRect().top;
    if (!(alt > 0)) return;
    ul.style.maxHeight = `${Math.ceil(alt)}px`;
    ul.classList.add('desborda');
    ul.tabIndex = 0; // es pot desplaçar amb el teclat
    const final = () => ul.classList.toggle('al-final', ul.scrollTop + ul.clientHeight >= ul.scrollHeight - 2);
    ul.onscroll = final;
    final();
  }
  function formatsVisibles() {
    retalla($('#on .mapa-resum .formats'), FORMATS_VISIBLES);
    retalla($('#on .estacio-fitxa .emplacaments'), EMPLACAMENTS_VISIBLES);
  }

  /* L'entrada: la de la marca si en té (js/hero.js), que es munta una sola vegada i només se'n
     refà el text; si no, la portada de sèrie. Dins de l'editor i amb «reduir moviment», quieta. */
  let heroi = null;
  function obertura() {
    const ob = $('#obertura');
    const cap = $('#nov-cap');
    const h = disseny();
    if (heroi && heroi.cfg !== h) { heroi.treu(); heroi = null; }
    disposa(h);
    if (!h) {
      ob.innerHTML = v.obertura(estat.M);
      compta(ob, 'ob');
      cap.hidden = true;
      cap.innerHTML = '';
      return;
    }
    if (!heroi) {
      const dinsEditor = previa && window.parent !== window;
      heroi = window.HERO.munta(ob, h, { quiet: dinsEditor || matchMedia('(prefers-reduced-motion: reduce)').matches, compta: (el) => compta(el, 'ob') });
    }
    heroi.text(v.heroi(estat.M, h));
    cap.innerHTML = v.capQuinzena(estat.M, h);
    const nMenu = $('.index a[href="#novetats"] b');
    const nCap = $('.cap-n', cap);
    if (nMenu && nCap) nCap.textContent = nMenu.textContent;
    cap.classList.toggle('de-portal', h.tipus === 'portal');
    cap.classList.toggle('cap', h.tipus === 'portal');
    cap.hidden = false;
  }

  function pintaTot(suau) {
    const q = m.Q[estat.M];
    fixos();
    rail($('.rail'));
    // «Les estacions» només surt si la quinzena en té alguna dada (abans de l'entrada: decideix l'ordre).
    const senseEstacions = !m.taulaEstacions(estat.M).camps.length;
    $('#estacions').hidden = senseEstacions;
    $('#nav-estacions').hidden = senseEstacions;
    obertura();
    const pub = diaPublicat(q);
    $('#barra-data').innerHTML = esc(m.t('barra.actualitzat', { data: '\u0001' })).replace('\u0001', `<span>${pub ? m.llarga(pub) : ''}</span>`);
    const total = m.deQuinzena(estat.M).length;
    $('#nov-meta').textContent = total ? m.quants(total, 'accio') : '';
    $('#on-meta').textContent = m.t('on.meta', { data: m.llarga(q.fi) });
    const h = disseny();
    $('.llista .subcap').hidden = !!(h && h.blocs && total);
    // disseny sobri (marca que ho demana): sense números ni subtítols als apartats i el peu reduït (ho fa el CSS)
    document.documentElement.classList.toggle('sobri', !!(h && h.sobri));
    Object.keys(PINTA).forEach((k) => pinta(k, suau));
    frontera(h);
    fos(h);
    miraBarra();
    document.title = m.t('pagina.titol', { data: pub ? m.curta(pub) : '' });
  }

  /* ---------- accions que es despleguen ---------- */
  /* Només una d'oberta a cada llista (checkpoint del 10/12): en obrir-ne una, es tanca la que hi hagués. */
  function obreAccio(id, obre) {
    if (obre) { estat.obertes.add(id); estat.tancades.delete(id); } else { estat.obertes.delete(id); estat.tancades.add(id); }
    const lis = $$('.accio').filter((li) => li.dataset.a === id);
    if (obre) {
      lis.forEach((li) => {
        const ol = li.closest('.accions');
        if (ol) $$('.accio.oberta', ol).forEach((x) => { if (x.dataset.a !== id) obreAccio(x.dataset.a, false); });
      });
    }
    lis.forEach((li) => {
      li.classList.toggle('oberta', obre);
      $('.a-cap', li).setAttribute('aria-expanded', obre);
    });
  }

  /* ---------- desplegables d'activacions i comunicació ---------- */
  function obreBloc(el) {
    const k = el.dataset.bloc;
    const obre = !el.classList.contains('obert');
    if (obre) estat.blocs.add(k); else estat.blocs.delete(k);
    el.classList.toggle('obert', obre);
    $('.bloc-cap', el).setAttribute('aria-expanded', obre);
    if (obre) $$('.com', el).forEach(carrusel);
  }

  /* ---------- frontera de dibuix (HEROS.<marca>.morro) ----------
     Un traçat que es parteix per la meitat just a la frontera de dalt de «Suports»: la meitat de dalt
     amb el color de l'apartat de sota i la de baix amb el de l'apartat de dalt (colors invertits).
     És una màscara (estil.css: .morro), així els colors surten del tema i no del fitxer. */
  /* L'entrada de la marca (recursos/heros/<marca>/hero.js): morro pot ser només el fitxer (amb els valors de l'estil) o un objecte:
     { src, proporcio: alt/ample del dibuix, i
       - o bé zoom: ample del dibuix respecte de la pantalla, x, y: punt central (0–1) que va a la frontera,
       - o bé caixa: { x, ample, dalt, baix } i dibuix: { ample, x, y, cx, cy }, tot en % de l'ample de la
         pantalla: la caixa és on es veu (dalt i baix, des de la frontera) i el centre del dibuix (cx, cy: 0–1)
         va a x, y (y des de la frontera, cap avall); aire (opcional, també en %): l'espai entre la caixa i
         el títol de Suports actius; colorBaix (opcional): color del traç per sota de la frontera }. */
  const VARS_MORRO = ['--ma', '--mz', '--fx', '--fy', '--bx', '--bw', '--bd', '--bb', '--dw', '--ax', '--ay'];
  function frontera(h) {
    const s = $('#presencia');
    let el = $(':scope > .morro', s);
    const mo = h && h.morro ? (typeof h.morro === 'string' ? { src: h.morro } : h.morro) : null;
    const arrel = document.documentElement;
    arrel.classList.toggle('amb-morro', !!mo && !s.hidden);
    ['--morro-h', '--morro-baix', '--morro-dalt', '--morro-aire'].forEach((k) => arrel.style.removeProperty(k));
    if (!mo || !mo.src || s.hidden) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div');
      el.className = 'morro';
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<i class="morro-a"></i><i class="morro-b"></i>';
      s.prepend(el);
    }
    el.style.setProperty('--morro', `url("${new URL(mo.src, location.href).href}")`);
    const c = mo.caixa;
    const d = mo.dibuix;
    const amb = !!(c && d && typeof mo.proporcio === 'number');
    el.classList.toggle('mc', amb);
    const v = amb
      ? { '--ma': mo.proporcio, '--bx': c.x, '--bw': c.ample, '--bd': c.dalt, '--bb': c.baix, '--dw': d.ample, '--ax': d.x, '--ay': d.y, '--fx': d.cx, '--fy': d.cy }
      : { '--ma': mo.proporcio, '--mz': mo.zoom, '--fx': mo.x, '--fy': mo.y };
    VARS_MORRO.forEach((k) => (typeof v[k] === 'number' ? el.style.setProperty(k, v[k]) : el.style.removeProperty(k)));
    // colorBaix (opcional): el color del traç per sota de la frontera, quan no ha de ser el del text de l'apartat
    if (typeof mo.colorBaix === 'string' && mo.colorBaix) el.style.setProperty('--morro-fg', mo.colorBaix); else el.style.removeProperty('--morro-fg');
    if (amb) {
      // l'espai que la caixa ocupa a cada banda de la frontera
      arrel.style.setProperty('--morro-dalt', `max(0px, ${c.dalt}vw)`);
      arrel.style.setProperty('--morro-baix', `max(0px, ${c.baix}vw)`);
      if (typeof mo.aire === 'number') arrel.style.setProperty('--morro-aire', `max(0px, ${mo.aire}vw)`);
    }
  }

  /* ---------- canvi de fons lligat al scroll (disseny sobri) ----------
     No es pinta cap degradat: les dues zones veïnes comparteixen un sol color, que va del de la primera
     al de la segona a mesura que la frontera puja per la pantalla (del 92 % fins just sota la barra).
     Si el pas és de clar a fosc (o al revés), el contingut de la zona que marxa s'esvaeix amb el scroll
     i el de la zona nova no apareix fins que el color ha arribat del tot; així no hi ha mai text sobre
     un to del mig. El peu sí que talla (no entra aquí), i l'entrada tampoc. */
  const fons = { parells: [], velats: new Set(), viu: false, raf: 0, font: new Map(), base: new Map() }; // font: zona → { fons, bg } que mostra ara
  const llum = (rgb) => { const [r, g, b] = (rgb.match(/[\d.]+/g) || [0, 0, 0]).map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
  const suau = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function fos(h) {
    const zones = $$('main [data-fons]').filter((z) => z.id !== 'obertura');
    zones.forEach((z) => {
      z.style.removeProperty('background-color');
      z.classList.remove('per-arribar', 'arribada');
    });
    fons.velats.forEach((z) => { const cx = z.querySelector(':scope > .cx'); if (cx) cx.style.removeProperty('opacity'); });
    fons.velats = new Set();
    fons.parells = [];
    fons.font = new Map();
    fons.base = new Map();
    // desactivat a petició (7/12): ara cap marca hi posa «fos: true» i els fons tallen net a la frontera
    fons.viu = !!(h && h.sobri && h.fos);
    if (!fons.viu) return;
    const visibles = zones.filter((z) => !z.closest('[hidden]'));
    visibles.forEach((z, i) => {
      const ant = visibles[i - 1];
      if (!ant) return;
      const A = getComputedStyle(ant).backgroundColor, B = getComputedStyle(z).backgroundColor;
      fons.base.set(ant, A).set(z, B);
      if (A === B) return;
      // pas fort: de clar a fosc o al revés (amb «reduir moviment» o dins de l'editor, el contingut no s'amaga)
      const fort = Math.abs(llum(A) - llum(B)) > 0.4 && !quiet;
      // les zones d'abans que encara es poden veure mentre dura el pas també prenen el color (sense tall a la pantalla)
      fons.parells.push({ ant, z, A, B, fort, abans: visibles.slice(0, i), vist: false });
    });
    pintaFons();
  }
  function pintaFons() {
    fons.raf = 0;
    if (!fons.viu || !fons.parells.length) return;
    const vh = innerHeight;
    const dalt = Math.max(80, vh * 0.12);
    const final = scrollY + vh >= document.documentElement.scrollHeight - 2;
    const color = new Map();
    const vela = new Map(); // zona → opacitat del contingut de la zona que marxa
    for (const par of fons.parells) {
      const { ant, z, A, B, fort, abans } = par;
      const y = z.getBoundingClientRect().top;
      // 0 quan la frontera entra per baix, 1 quan arriba sota la barra (la zona nova ja omple la pantalla)
      const p = final ? 1 : Math.min(1, Math.max(0, (vh * 0.92 - y) / (vh * 0.92 - dalt)));
      const barreja = (de0) => (p <= 0 ? de0 : p >= 1 ? B : `color-mix(in oklab, ${B} ${(p * 100).toFixed(1)}%, ${de0})`);
      const bg = barreja(A);
      const de = p >= 0.55 ? z : ant;
      const surten = p > 0 ? abans.filter((x) => x === ant || x.getBoundingClientRect().bottom > 0) : [];
      surten.forEach((x) => color.set(x, { bg: barreja(fons.base.get(x) || A), de }));
      if (p > 0 || !color.has(z)) color.set(z, { bg, de });
      if (!fort) continue;
      // la zona que marxa s'esvaeix amb el scroll; la nova surt quan el color ha arribat
      // (i no es torna a amagar fins que no tornes ben amunt, perquè no parpellegi)
      surten.forEach((x) => vela.set(x, 1 - suau(0.35, 0.9, p)));
      if (p >= 1) par.vist = true; else if (p < 0.7) par.vist = false;
      z.classList.toggle('per-arribar', !par.vist);
      z.classList.toggle('arribada', par.vist);
    }
    fons.font = new Map();
    color.forEach(({ bg, de }, z) => {
      z.style.backgroundColor = bg;
      fons.font.set(z, { fons: de.dataset.fons, bg });
    });
    // només es toca l'opacitat que posa aquest pas (la de l'apartat que destapa la X és de js/hero.js)
    new Set([...fons.velats, ...vela.keys()]).forEach((x) => {
      const cx = x.querySelector(':scope > .cx');
      if (cx && !x.matches('.arribada, .per-arribar')) cx.style.opacity = vela.has(x) ? vela.get(x).toFixed(3) : '';
    });
    fons.velats = new Set(vela.keys());
    miraBarra(); // la barra pren el color que la zona de sota mostra ara
  }
  addEventListener('scroll', () => { if (fons.viu && !fons.raf) fons.raf = requestAnimationFrame(pintaFons); }, { passive: true });
  addEventListener('resize', () => { if (fons.viu) pintaFons(); });

  /* ---------- carrusel d'històries de Comunicació ----------
     Les fletxes només surten si les històries no hi caben; el recompte diu quines es veuen. */
  function carrusel(c) {
    const p = $('.com-pista', c);
    const nav = $('.com-nav', c);
    if (!p || !nav) return;
    const cards = $$('.com-h', p);
    const sobra = p.scrollWidth - p.clientWidth > 4;
    nav.hidden = !sobra;
    const fi = p.scrollLeft >= p.scrollWidth - p.clientWidth - 2;
    p.classList.toggle('mes-dreta', sobra && !fi);
    p.classList.toggle('mes-esq', sobra && p.scrollLeft > 2);
    if (!sobra) return;
    const a = p.getBoundingClientRect();
    const dins = cards.map((x, i) => [i, x.getBoundingClientRect()]).filter(([, r]) => r.left >= a.left - 2 && r.right <= a.right + 2).map(([i]) => i);
    $('.com-on', nav).textContent = dins.length ? `${dins[0] + 1}–${dins[dins.length - 1] + 1} de ${cards.length}` : '';
    $('.com-pas.ant', nav).disabled = p.scrollLeft <= 2;
    $('.com-pas:not(.ant)', nav).disabled = p.scrollLeft >= p.scrollWidth - p.clientWidth - 2;
  }
  const carrusels = () => $$('.com').forEach(carrusel);
  document.addEventListener('scroll', (ev) => { const c = ev.target.closest && ev.target.closest('.com'); if (c) carrusel(c); }, true);
  addEventListener('resize', carrusels);

  /* ---------- selector d'estació d'«On es veu la marca» ---------- */
  function rail(el) {
    el.hidden = m.unica;
    el.innerHTML = `<button type="button" data-v="totes" aria-pressed="${estat.on === 'totes'}">${esc(m.t('selector.totes'))}</button>${m.ORDRE.map((e) => `<button type="button" data-v="${e}" aria-pressed="${estat.on === e}">${esc(m.nomEst(e))}</button>`).join('')}<i class="rail-fil" aria-hidden="true"></i>`;
    mouFil(el);
  }
  function mouFil(el) {
    const b = $('[aria-pressed=true]', el);
    const f = $('.rail-fil', el);
    if (!b || !f) return;
    f.style.transform = `translateX(${b.offsetLeft}px)`;
    f.style.width = b.offsetWidth + 'px';
  }
  function tria(valor, suau = true) {
    if (m.unica || estat.on === valor) return;
    estat.on = valor;
    const el = $('.rail');
    $$('button', el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === valor));
    mouFil(el);
    pinta('on', suau);
  }

  /* ---------- aparicions ---------- */
  const io = 'IntersectionObserver' in window && !quiet
    ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('vist'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' })
    : null;
  function observa(arrel) {
    $$('[data-rev]', arrel).forEach((el) => (io ? io.observe(el) : el.classList.add('vist')));
  }

  /* ---------- la barra pren el fons de la zona que hi ha a sota ---------- */
  let miraBarra = () => {}; // es torna a mirar quan la web es repinta (l'entrada pot haver canviat)
  function barra() {
    const b = $('#barra');
    // es busquen cada vegada: l'ordre dels apartats pot canviar (disposa)
    const zones = () => $$('main [data-fons], footer');
    const seccions = () => $$('main > section, .hp-porta > section, footer');
    const enllacos = () => $$('.index a');
    let marc = false;
    // data-espera: una zona que encara és darrere de l'entrada «portal» (js/hero.js) no compta
    const sota = (llista, y) => { let x = llista[0]; llista.forEach((z) => { if (!z.closest('[hidden]') && !z.hasAttribute('data-espera') && z.getBoundingClientRect().top <= y) x = z; }); return x; };
    const mira = () => {
      marc = false;
      const z = sota(zones(), b.offsetHeight / 2);
      // quan la X de l'entrada «portal» ja ho cobreix tot, la barra pren els colors de la zona següent
      const cobert = z.hasAttribute('data-cobert') && z.nextElementSibling;
      const ara = !cobert && fons.font.get(z);
      b.dataset.fons = ara ? ara.fons : (cobert || z).dataset.fons;
      if (ara) b.style.backgroundColor = ara.bg; else b.style.removeProperty('background-color');
      // transparent damunt de l'entrada de marca, però només mentre el pla omple la pantalla:
      // quan es desenganxa i puja, el text de l'entrada passaria per sota la barra
      b.classList.toggle('sobre-hero', z.hasAttribute('data-hero') && z.getBoundingClientRect().bottom >= innerHeight - 1);
      b.classList.toggle('enlaire', scrollY > 8);
      const seccio = sota(seccions(), innerHeight * 0.4);
      enllacos().forEach((a) => a.classList.toggle('ara', a.getAttribute('href') === '#' + seccio.id));
    };
    addEventListener('scroll', () => { if (!marc) { marc = true; requestAnimationFrame(mira); } }, { passive: true });
    addEventListener('resize', () => { mira(); mouFil($('.rail')); formatsVisibles(); });
    miraBarra = mira;
    mira();
  }

  /* ---------- quadre de fotografies dels suports (acordió per files) ----------
     En passar per una casella, la seva fila i ella creixen una mica i les altres s'aprimen una mica; les
     altres files no es deformen. La casella activa es queda una part (CREIX) de l'espai que deixen les altres,
     en amplada i en alçada, i com a molt creix un 45 % (MAX_CREIX) de cada costat. Els pesos (--g) són mides en
     píxels, sempre a la mateixa escala, perquè la transició sigui uniforme. Cada fila pot tenir un nombre
     diferent de caselles (js/vistes.js, quadre). */
  const CREIX = 0.22, MAX_CREIX = 1.45;
  function posaQuadre(q, i) {
    const files = $$('.q-fila', q);
    const nf = files.length;
    const gap = parseFloat(getComputedStyle(q).rowGap) || 0;
    const H = q.clientHeight - gap * (nf - 1);
    const ample = (fila) => q.clientWidth - gap * (fila.children.length - 1);
    const fig = i >= 0 ? $$('figure', q)[i] : null;
    const fa = fig && fig.parentElement;
    let rh = Array(nf).fill(H / nf), wa = 0;
    if (fig) {
      const n = fa.children.length, W = ample(fa);
      // les caselles petites no baixen de 56 × 48 px, perquè es reconegui què hi ha a cada foto
      wa = Math.min(W / n + (W - W / n) * CREIX, MAX_CREIX * W / n, W - (n - 1) * Math.min(56, W / n));
      const ha = Math.min(H / nf + (H - H / nf) * CREIX, MAX_CREIX * H / nf, H - (nf - 1) * Math.min(48, H / nf));
      const f = files.indexOf(fa);
      if (nf > 1) rh = rh.map((_, k) => (k === f ? ha : (H - ha) / (nf - 1)));
    }
    files.forEach((fila, k) => {
      fila.style.setProperty('--g', rh[k].toFixed(2));
      const n = fila.children.length, W = ample(fila);
      [...fila.children].forEach((cel) => cel.style.setProperty('--g',
        (fila !== fa ? W / n : cel === fig ? wa : (W - wa) / (n - 1)).toFixed(2)));
    });
  }
  function obreQuadre(fig) {
    const q = fig.closest('.quadre');
    const figs = $$('figure', q);
    const i = figs.indexOf(fig);
    if (figs.length < 2 || q.dataset.actiu === String(i)) return;
    // El primer cop, els pesos passen de 1 (CSS) a píxels: aquest canvi d'escala s'ha de fer sense transició,
    // perquè si no s'anima de 1 a ~300 i gairebé tot el moviment cau al primer instant (anava «de tirón»).
    if (!q.dataset.actiu && !q.dataset.escala) {
      q.classList.add('sense-tr');
      posaQuadre(q, -1);
      q.getBoundingClientRect();
      q.classList.remove('sense-tr');
      q.dataset.escala = '1';
    }
    q.dataset.actiu = i;
    q.classList.add('obert');
    figs.forEach((x, k) => x.classList.toggle('actiu', k === i));
    posaQuadre(q, i);
  }
  function tancaQuadre(q) {
    if (!q.classList.contains('obert')) return;
    q.dataset.actiu = '';
    q.classList.remove('obert');
    $$('figure', q).forEach((x) => x.classList.remove('actiu'));
    posaQuadre(q, -1);
  }
  const quadreQuiet = (q) => q.matches(':hover') || !!q.querySelector(':focus-visible');

  /* ---------- visor ----------
     Una fotografia s'obre des d'on s'ha clicat (una casella, una tira, la portada) i hi torna en tancar:
     translació i escala, i un retall que comença ensenyant només el que ensenyava la casella. */
  const visor = { gal: [], i: 0, id: '', torna: null, tancant: false };
  const VOL = 520;
  const CORBA = 'cubic-bezier(.2, .7, .1, 1)';
  const FONS = ['rgba(15, 12, 11, 0)', 'rgb(15, 12, 11)'];
  function desDe(el, img) {
    const T = el.getBoundingClientRect();
    const F = img.getBoundingClientRect();
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (!T.width || !T.height || !F.width || !iw || T.bottom < 0 || T.top > innerHeight) return null;
    const st = Math.max(T.width / iw, T.height / ih); // la foto a la casella, amb object-fit: cover
    const k = (iw * st) / F.width;
    const vx = T.left + T.width / 2 - (iw * st) / 2, vy = T.top + T.height / 2 - (ih * st) / 2;
    const ix = (iw * st - T.width) / 2 / k, iy = (ih * st - T.height) / 2 / k;
    // les cantonades arrodonides de la casella passen a les de la foto oberta
    const R = Math.max(...[el, el.parentElement].map((x) => parseFloat(getComputedStyle(x).borderTopLeftRadius) || 0));
    const Rf = parseFloat(getComputedStyle(img).borderTopLeftRadius) || 0;
    return [
      { transform: `translate(${vx - F.left}px, ${vy - F.top}px) scale(${k})`, clipPath: `inset(${iy}px ${ix}px round ${(R / k).toFixed(2)}px)` },
      { transform: 'translate(0px, 0px) scale(1)', clipPath: `inset(0px 0px round ${Rf}px)` },
    ];
  }
  const voraVisor = () => $$('#visor > button, #visor-peu');
  function mostra() {
    const x = visor.gal[visor.i];
    const caixa = $('#visor-media');
    caixa.innerHTML = x.tipus === 'video'
      ? `<video src="${esc(x.src)}" poster="${esc(x.poster || '')}" controls autoplay playsinline></video>`
      : `<img src="${esc(x.src)}" alt="${esc(x.alt)}">`;
    $('#visor-peu').innerHTML = `<span>${esc(x.peu || '')}</span><span>${visor.i + 1} / ${visor.gal.length}</span>`;
    $('#visor').classList.toggle('sol', visor.gal.length < 2);
  }
  function obreVisor(id, i, origen) {
    visor.gal = v.galeries[id] || [];
    if (!visor.gal.length) return;
    visor.id = id;
    visor.i = Math.min(i, visor.gal.length - 1);
    visor.torna = origen;
    const vz = $('#visor');
    vz.hidden = false;
    document.documentElement.classList.add('amb-visor');
    mostra();
    $('.visor-tanca').focus({ preventScroll: true });
    const img = $('#visor-media img');
    if (quiet || !img || !origen || !origen.querySelector || !origen.querySelector('img')) return;
    vz.style.animation = 'none';
    img.style.animation = 'none';
    img.style.visibility = 'hidden';
    vz.animate([{ backgroundColor: FONS[0] }, { backgroundColor: FONS[1] }], { duration: VOL * 0.8, easing: 'ease-out' });
    voraVisor().forEach((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: VOL * 0.6, fill: 'backwards' }));
    (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => {
      img.style.visibility = '';
      const k = img.isConnected && desDe(origen, img);
      if (!k) return;
      img.style.transformOrigin = '0 0';
      origen.style.opacity = 0;
      img.animate(k, { duration: VOL, easing: CORBA }).finished.catch(() => {}).then(() => { origen.style.opacity = ''; });
    });
  }
  async function tancaVisor() {
    const vz = $('#visor');
    if (vz.hidden || visor.tancant) return;
    const img = $('#visor-media img');
    const desti = !quiet && img && $(`[data-gal="${visor.id}"][data-i="${visor.i}"]`);
    const k = desti && desDe(desti, img);
    if (k) {
      visor.tancant = true;
      img.style.animation = 'none';
      img.style.transformOrigin = '0 0';
      desti.style.opacity = 0;
      voraVisor().forEach((el) => { el.style.opacity = 0; });
      vz.style.animation = 'none';
      vz.animate([{ backgroundColor: FONS[1] }, { backgroundColor: FONS[0] }], { duration: VOL * 0.8, easing: 'ease-in', fill: 'forwards' });
      await img.animate(k.reverse(), { duration: VOL * 0.85, easing: CORBA, fill: 'forwards' }).finished.catch(() => {});
      desti.style.opacity = '';
      visor.tancant = false;
    }
    vz.hidden = true;
    vz.getAnimations().forEach((a) => a.cancel());
    vz.style.animation = '';
    voraVisor().forEach((el) => { el.style.opacity = ''; });
    $('#visor-media').innerHTML = '';
    document.documentElement.classList.remove('amb-visor');
    if (visor.torna && visor.torna.isConnected) visor.torna.focus({ preventScroll: true });
    $$('.quadre.obert').forEach((q) => { if (!quadreQuiet(q)) tancaQuadre(q); });
  }
  const pas = (d) => { visor.i = (visor.i + d + visor.gal.length) % visor.gal.length; mostra(); };

  /* ---------- anar a una acció (des de l'editor): l'obre i la porta a la vista ---------- */
  function vesA(id) {
    const el = document.getElementById('a-' + id);
    if (!el) return;
    const bloc = el.closest('.bloc-acc:not(.obert)');
    if (bloc) obreBloc(bloc);
    obreAccio(id, true);
    setTimeout(() => {
      porta(el, { behavior: quiet ? 'auto' : 'smooth', block: 'start' });
      el.classList.add('assenyalada');
      setTimeout(() => el.classList.remove('assenyalada'), 2200);
    }, quiet ? 0 : 220);
  }

  /* ---------- esdeveniments ---------- */
  document.addEventListener('click', (ev) => {
    if (!m) return;
    const rb = ev.target.closest('.rail button');
    if (rb) return tria(rb.dataset.v);
    const cd = ev.target.closest('[data-com-dia]');
    if (cd) {
      const c = cd.closest('.com');
      const p = $('.com-pista', c);
      // el dia és el de cada captura: es va a la primera història d'aquell dia i se'n marca el grup
      const h1 = $(`.com-h[data-dia="${cd.dataset.comDia}"]`, p);
      const g = h1 ? h1.closest('.com-grup') : $(`.com-grup[data-dia="${cd.dataset.comDia}"]`, p);
      const on = h1 || g;
      if (on) p.scrollTo({ left: (h1 ? on.getBoundingClientRect().left - p.getBoundingClientRect().left + p.scrollLeft : on.offsetLeft - p.offsetLeft), behavior: quiet ? 'auto' : 'smooth' });
      $$('.com-grup', p).forEach((x) => x.classList.toggle('marcat', x === g));
      return;
    }
    const cp = ev.target.closest('[data-com]');
    if (cp) { const p = $('.com-pista', cp.closest('.com')); return p.scrollBy({ left: +cp.dataset.com * p.clientWidth * 0.85, behavior: quiet ? 'auto' : 'smooth' }); }
    const g = ev.target.closest('[data-gal]');
    if (g) return obreVisor(g.dataset.gal, +g.dataset.i, g);
    const vz = ev.target.closest('[data-visor]');
    if (vz) return vz.dataset.visor === 'tanca' ? tancaVisor() : pas(vz.dataset.visor === 'seg' ? 1 : -1);
    if (ev.target.id === 'visor') return tancaVisor();
    const cap = ev.target.closest('.a-cap');
    if (cap) { const li = cap.closest('.accio'); return obreAccio(li.dataset.a, !li.classList.contains('oberta')); }
    const bc = ev.target.closest('.bloc-cap');
    if (bc) return obreBloc(bc.closest('.bloc-acc'));
    const p = ev.target.closest('[data-tria]');
    if (p) {
      tria(p.dataset.tria);
      if (p.hasAttribute('data-presencia')) porta($('#presencia'), { behavior: quiet ? 'auto' : 'smooth', block: 'start' });
      return;
    }
    // l'apartat que hi ha darrere de l'entrada «portal» és enganxat: s'hi va al final de l'entrada
    const ancora = ev.target.closest('a[href^="#"]');
    const desti = ancora && document.getElementById(ancora.getAttribute('href').slice(1));
    if (desti && heroi && heroi.final && (desti.classList.contains('hp-seg') || (ancora.id === 'signatura' && $('.hp-porta')))) {
      ev.preventDefault();
      return window.scrollTo({ top: desti.classList.contains('hp-seg') ? heroi.final() : 0, behavior: quiet ? 'auto' : 'smooth' });
    }
    if (ev.target.closest('[data-llista]')) return porta($('#nov-cap:not([hidden])') || $('.llista'), { behavior: quiet ? 'auto' : 'smooth', block: 'start' });
  });

  // quadre de fotografies: s'obre en passar-hi el ratolí o amb el teclat; es tanca en sortir-ne
  document.addEventListener('pointerover', (ev) => {
    const fig = ev.target.closest && ev.target.closest('.quadre figure');
    if (fig) obreQuadre(fig);
  });
  document.addEventListener('pointerout', (ev) => {
    const q = ev.target.closest && ev.target.closest('.quadre');
    if (q && !q.contains(ev.relatedTarget) && $('#visor').hidden && !q.querySelector(':focus-visible')) tancaQuadre(q);
  });
  document.addEventListener('focusin', (ev) => {
    const fig = ev.target.matches && ev.target.matches(':focus-visible') && ev.target.closest('.quadre figure');
    if (fig) obreQuadre(fig);
  });
  document.addEventListener('focusout', (ev) => {
    const q = ev.target.closest && ev.target.closest('.quadre');
    if (q && !q.contains(ev.relatedTarget) && $('#visor').hidden && !q.matches(':hover')) tancaQuadre(q);
  });

  document.addEventListener('keydown', (ev) => {
    if ($('#visor').hidden) return;
    if (ev.key === 'Escape') tancaVisor();
    if (ev.key === 'ArrowRight') pas(1);
    if (ev.key === 'ArrowLeft') pas(-1);
  });

  /* ---------- vista prèvia des de l'editor ----------
     web → editor   { tipus: 'quadern:llesta' }  i  { tipus: 'quadern:edita', ves } (s'ha clicat un tros de la web)
     editor → web   { tipus: 'quadern:dades', dades }  i  { tipus: 'quadern:ves', seccio, estacio, accio, part, seguint, quiet } */
  /* Dins de l'editor, scrollIntoView també mouria la finestra de l'editor: allà només es mou la web.
     Fora de la vista prèvia (el que obre el client) és el scrollIntoView de sempre. */
  function porta(el, opc) {
    if (!document.documentElement.classList.contains('vista-previa') || window.parent === window) return el.scrollIntoView(opc);
    const r = el.getBoundingClientRect();
    const marge = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const dalt = opc.block === 'center' ? r.top + window.scrollY - marge - (window.innerHeight - marge - r.height) / 2 : r.top + window.scrollY - marge;
    window.scrollTo({ top: Math.max(0, dalt), behavior: opc.behavior });
  }

  /** El tros de la web que correspon al que l'editor té al davant.
      { accio } una acció · { part } un tros de la portada o la llista · { seccio } un apartat o el grup d'una estació (g-<clau>). */
  function tros(msg) {
    if (msg.accio) return document.getElementById('a-' + msg.accio);
    const ob = $('#obertura');
    // el titular i l'entradeta són a la portada de sèrie o, si la marca té entrada pròpia, a sota (#nov-cap)
    const titular = $('.hp-quan') || document.getElementById('t-novetats');
    if (msg.part === 'titular' || msg.part === 'periode') return titular || ob;
    if (/^bloc-/.test(msg.part || '')) return $(`.bloc-acc[data-bloc="${msg.part.slice(5)}"]`) || $('.blocs') || $('.llista');
    if (msg.part === 'text') return $('.ob-veu, .nov-veu') || titular || ob;
    if (msg.part === 'foto') return $('.ob-foto', ob) || ob;
    if (msg.part === 'xifres') return $('.fets', ob) || ob;
    if (msg.part === 'portada') return ob;
    if (msg.part === 'llista') return $('.llista');
    if (msg.part === 'blocs') return $('.blocs') || $('.llista');
    const el = msg.seccio && document.getElementById(msg.seccio);
    if (el) return /^g-/.test(msg.seccio) ? el.closest('.grup') || el : el;
    // una estació sense cap acció no té grup a la web: surt a la línia de «sense acció pròpia»
    return /^g-/.test(msg.seccio || '') ? $('.grup-sense') || $('.llista') : null;
  }
  /** Cap a on porta l'editor un clic a la web: la pantalla i el camp on es canvia allò. */
  function onSedita(t) {
    const a = t.closest('.accio[data-a], .com-grup[data-a]');
    if (a) return { p: 'quinzena', camp: 'a-' + a.dataset.a, accio: a.dataset.a };
    const bc = t.closest('.bloc-acc[data-bloc]');
    if (bc) return { p: 'quinzena', camp: 'bloc-' + bc.dataset.bloc };
    const g = t.closest('.grup[data-grup]');
    if (g) return { p: 'quinzena', camp: 'g-' + g.dataset.grup };
    // a l'entrada de marca hi ha el període: es canvia a dalt de tot de l'editor
    if (t.closest('.hp-quan')) return { p: 'quinzena', camp: 'periode' };
    if (t.closest('#t-novetats') && !$('.hp-quan')) return { p: 'quinzena', camp: 'titular' };
    if (t.closest('.ob-veu, .nov-veu')) return { p: 'quinzena', camp: 'text' };
    if (t.closest('#nov-cap')) return { p: 'quinzena', camp: 'portada' };
    if (t.closest('#obertura')) return { p: 'quinzena', camp: t.closest('.ob-foto') ? 'portada-foto' : t.closest('.fets') ? 'portada-xifres' : 'portada' };
    if (t.closest('.llista')) return { p: 'quinzena', camp: 'accions' };
    if (t.closest('#presencia')) {
      const b = t.closest('.rail button, [data-tria]');
      const k = b ? b.dataset.v || b.dataset.tria : estat.on;
      return { p: 'marca', k: m.ORDRE.includes(k) ? k : undefined };
    }
    if (t.closest('#estacions')) return { p: 'quinzena', camp: 'estacions-q' };
    return null;
  }

  function escoltaEditor() {
    const editor = window.parent !== window ? window.parent : window.opener;
    if (!editor) return;
    document.documentElement.classList.add('vista-previa');
    if (lectura) document.documentElement.classList.add('lectura');
    const dins = window.parent !== window && !lectura; // dins de l'editor; si no, és la pestanya que s'obre a part (o la vista ràpida d'una versió)
    let ara = null; // el que l'editor té al davant: es torna a marcar cada vegada que la web es repinta
    /** Marca el tros (només dins de l'editor: la pestanya a part és la web tal com la veurà el client) i el torna. */
    const marca = () => {
      $$('.en-edicio').forEach((x) => x.classList.remove('en-edicio'));
      const el = ara && tros(ara);
      if (!el || el.hidden) return null;
      if (dins) el.classList.add('en-edicio');
      return el;
    };
    /** Només es mou si el tros no es veu: si ja és a la pantalla, n'hi ha prou de marcar-lo. */
    const esVeu = (el) => {
      const r = el.getBoundingClientRect();
      const dalt = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      return r.height > window.innerHeight - dalt ? r.top <= window.innerHeight * 0.45 && r.bottom >= window.innerHeight * 0.6 : r.top >= dalt - 8 && r.bottom <= window.innerHeight;
    };
    window.addEventListener('message', (ev) => {
      if (ev.source !== editor || ev.origin !== location.origin || !ev.data) return;
      const msg = ev.data;
      if (msg.tipus === 'quadern:dades') {
        const primer = !m;
        if (!carrega(msg.dades)) return;
        if (!$('#visor').hidden) tancaVisor();
        // a la vista ràpida, activacions i comunicació surten desplegades: es veu tot el que es va publicar
        if (lectura) {
          estat.blocs.add('activacio'); estat.blocs.add('comunicacio');
          for (const a of msg.dades.accions || []) estat.obertes.add(a.id); // i cada acció, oberta: es veu tot el que hi havia
          window.scrollTo(0, 0);
        }
        pintaTot(false);
        marca();
        if (primer) arrenca();
      } else if (msg.tipus === 'quadern:ves' && m) {
        ara = msg;
        if (msg.accio && !msg.seguint) { vesA(msg.accio); marca(); return; }
        if (msg.estacio && msg.seccio === 'presencia' && m.ORDRE.includes(msg.estacio)) tria(msg.estacio, false);
        const el = marca();
        if (!el) return;
        // «seguint»: l'editor només diu què té al davant; «quiet»: ve d'un clic a la web, que ja és on toca
        if (msg.quiet || (msg.seguint && esVeu(el))) return;
        const curt = el.getBoundingClientRect().height < window.innerHeight * 0.6;
        porta(el, { behavior: 'auto', block: msg.seguint && curt ? 'center' : 'start' });
      }
    });
    // A la vista ràpida, Esc la tanca i les fletxes passen de versió (si no hi ha el visor de fotografies obert).
    if (lectura) {
      document.addEventListener('keydown', (ev) => {
        if (!$('#visor').hidden || ev.metaKey || ev.ctrlKey || ev.altKey) return;
        const tecla = { Escape: 'tanca', ArrowLeft: 'abans', ArrowRight: 'despres' }[ev.key];
        if (tecla) { ev.preventDefault(); editor.postMessage({ tipus: 'quadern:tecla', tecla }, location.origin); }
      });
    }
    // Dins de l'editor, clicar un tros de la web hi porta el camp on es canvia. El clic continua fent el que fa a la web.
    if (dins) {
      document.documentElement.classList.add('dins-editor');
      document.addEventListener('click', (ev) => {
        if (!m || !ev.target.closest || ev.target.closest('#visor')) return;
        const ves = onSedita(ev.target);
        if (ves) editor.postMessage({ tipus: 'quadern:edita', ves }, location.origin);
        // tret del visor de fotografies, que aquí taparia la web: per veure'l hi ha «Obre-la en una pestanya»
        if (ves && ev.target.closest('[data-gal]')) { ev.preventDefault(); ev.stopPropagation(); }
      }, true);
    }
    editor.postMessage({ tipus: 'quadern:llesta' }, location.origin);
  }

  /* ---------- estat de les estacions en viu ---------- */
  /* Dies oberts, km i pistes surten de la captura diària, que serveix /estacions (una funció del servidor, a l'arrel
     del lloc). Es demana un cop en obrir la pàgina. Si no respon, no hi és (en local) o no té cap dia del període,
     no canvia res: es queda el que hi ha publicat. */
  async function estacionsEnViu() {
    let d = null;
    try {
      const r = await fetch(new URL('../estacions', document.baseURI), { headers: { Accept: 'application/json' } });
      if (r.ok) d = await r.json();
    } catch { /* sense xarxa o sense funció */ }
    if (!d || !d.dies || typeof d.dies !== 'object' || Array.isArray(d.dies)) return;
    N.viu = d;
    if (!m) return; // a la vista prèvia, l'esborrany encara no ha arribat: es pintarà amb les dades ja posades
    // si l'apartat no sortia (cap dada publicada) i ara sí, cal refer l'ordre de la pàgina; si no, n'hi ha prou amb l'apartat
    if ($('#estacions').hidden !== !m.taulaEstacions(estat.M).camps.length) pintaTot(false); else pinta('est', false);
  }

  /* ---------- arrencada ---------- */
  let arrencat = false;
  function arrenca() {
    if (arrencat) return;
    arrencat = true;
    observa(document);
    barra();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { mouFil($('.rail')); formatsVisibles(); });
    requestAnimationFrame(() => document.documentElement.classList.add('a-punt'));
  }

  if (previa) escoltaEditor();
  estacionsEnViu();
  if (carrega(window.DADES)) {
    pintaTot(false);
    arrenca();
  } else if (!previa) {
    $('#obertura').innerHTML = '<p class="sense-dades">Encara no s’ha publicat cap versió d’aquesta web.</p>';
  }
})();
