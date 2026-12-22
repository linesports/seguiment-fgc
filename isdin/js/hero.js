/* Entrada de marca (hero): la imatge pròpia d'una marca que obre la web. És igual cada quinzena i val per
   a tot el patrocini: mai no es lliga a una acció, un suport o una estació. Si hi surten estacions, hi
   surten totes i iguals. El titular de la quinzena, que sí que pot parlar d'una acció, va a sota.
   Una marca sense entrada pròpia fa servir la portada de sèrie (titular, fotografia de la quinzena i xifres).

   No forma part de les dades: és del disseny de cada marca, com el logotip. La configuració i els fitxers
   són a recursos/heros/<marca>/ (hero.js i els dibuixos) i el publicador només copia els de la marca.
   Aquí hi ha el que és comú: el format «portal» i com es munta. */
(function () {
  /* El format «portal» (7/12), el que fan servir les marques que tenen entrada pròpia:
     - «Portal»: els dos logotips i una X al mig, sobre el color fosc de la marca. Amb el scroll, la càmera
       entra per la X, que s'obre fins a omplir la pantalla i deixa veure la web que hi ha al darrere.
     - Després, primer les estacions (són el que es veu a través de la X), les accions en dos desplegables
       (activacions i comunicació) i les estacions en columnes.
     - Disseny sobri: sense números ni subtítols als apartats i peu reduït amb drets.
     - La frontera de Suports actius porta un dibuix de la marca en traçat, partit per la frontera.
     Una marca que també patrocina estacions d'un altre operador hi afegeix els seus logotips amb «socis»
     ([{ src, nom }]): van a la dreta del primer, separats per una X petita (ISDIN × Pirineu365 × Grandvalira).
     La X gran, la del mig de la pantalla, continua sent l'única per on s'entra. «marcaAlt» fa més alt el
     logotip de la marca quan porta un lema a sota (1 = la mida de sèrie).
     El logotip de Pirineu365 és una versió d'un sol color vectoritzada d'un PNG: falta el vector oficial.
     Cada marca en té una còpia a la seva carpeta perquè el publicador només copia recursos/heros/<marca>/.
     Les entrades que s'han provat i no es fan servir són a _arxiu_heros/, fora de la web. */
  const portal = (marca, cfg) => ({
    tipus: 'portal',
    carpeta: `recursos/heros/${marca}`,
    soci: `recursos/heros/${marca}/pirineu365.svg`,
    sociNom: 'Pirineu365',
    titol: 'Patrocini per estacions',
    ordre: ['estacions', 'novetats', 'presencia'],
    blocs: true,
    estacions: 'columnes',
    sobri: true,
    ...cfg,
  });

  /* Les entrades de cada marca no són aquí: cada marca té la seva a recursos/heros/<marca>/hero.js, que es
     dona d'alta amb HERO.registra(). Així la web publicada d'una marca només porta la seva (el publicador
     deixa a index.html només el fitxer de la marca) i no hi ha res d'una marca dins de la d'una altra. */
  const HEROS = {};

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const rampa = (x, a, b) => clamp((x - a) / (b - a));
  const suau = (t) => t * t * (3 - 2 * t);
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /**
   * Munta l'entrada dins de zona. La capa de text la posa la web amb text(html) cada vegada que es
   * repinta; la imatge i el moviment es queden muntats.
   * opc.quiet: sense moviment (vista prèvia de l'editor o «reduir moviment»): un sol fotograma, amb
   *            tot el text a la vista.
   * opc.compta(el): fa comptar les xifres (quan arriben a la vista).
   */
  function munta(zona, cfg, opc) {
    if (cfg.tipus === 'portal') return muntaPortal(zona, cfg, opc);
    const quieta = !!opc.quiet;
    const N = cfg.n;
    const fitxer = (i) => `${cfg.carpeta}/f${String(i).padStart(3, '0')}.webp`;
    zona.setAttribute('data-hero', cfg.tipus);
    zona.innerHTML = `<div class="hl${quieta ? ' quieta' : ''}"><div class="hl-fix">
      ${quieta ? `<img class="hl-foto" src="${esc(fitxer(0))}" alt="${esc(cfg.alt)}" fetchpriority="high">` : '<canvas class="hl-llenc" aria-hidden="true"></canvas>'}
      <div class="hl-ombra" aria-hidden="true"></div>
      <div class="hl-text"></div>
      ${quieta ? '' : '<p class="hl-pista" aria-hidden="true"><span>Baixa a poc a poc</span><i></i></p>'}
      ${cfg.nota ? `<p class="hl-nota">${esc(cfg.nota)}</p>` : ''}
    </div></div>`;
    const hl = zona.querySelector('.hl');
    const capa = zona.querySelector('.hl-text');
    let comptat = false;
    let atura = () => {};

    const api = {
      cfg,
      /** La capa de text: s'hi torna a posar cada vegada que la web es repinta. */
      text(html) {
        capa.innerHTML = html;
        if (quieta || comptat) opc.compta(capa);
      },
      treu() { atura(); zona.removeAttribute('data-hero'); zona.innerHTML = ''; },
    };
    if (quieta) return api;

    /* ---------- el pla, dibuixat en un llenç segons el scroll ---------- */
    const fix = hl.querySelector('.hl-fix');
    const canvas = hl.querySelector('canvas');
    const c = canvas.getContext('2d', { alpha: false });
    const imatges = new Array(N);
    let dibuixat = -1;
    // primer el primer fotograma, després un de cada vuit, després la resta
    const ordre = [...new Set([0, ...Array.from({ length: N }, (_, i) => i).filter((i) => i % 8 === 0), ...Array.from({ length: N }, (_, i) => i)])];
    ordre.forEach((i) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => { imatges[i] = im; dibuixat = -1; if (i === 0) hl.classList.add('a-punt'); };
      im.src = fitxer(i);
    });
    const proper = (i) => { for (let d = 0; d < N; d++) { if (imatges[i - d]) return imatges[i - d]; if (imatges[i + d]) return imatges[i + d]; } return null; };

    // el ratolí mou una mica l'enquadrament
    const p = { x: 0, y: 0, tx: 0, ty: 0 };
    fix.addEventListener('pointermove', (ev) => {
      const r = fix.getBoundingClientRect();
      p.tx = clamp(((ev.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      p.ty = clamp(((ev.clientY - r.top) / r.height) * 2 - 1, -1, 1);
    });
    fix.addEventListener('pointerleave', () => { p.tx = 0; p.ty = 0; });

    function posa(im, alfa, W, H) {
      const ar = W / H;
      const ai = im.naturalWidth / im.naturalHeight;
      const z = 1.035; // marge per al moviment del ratolí
      const sw = (ai > ar ? im.naturalHeight * ar : im.naturalWidth) / z;
      const sh = (ai > ar ? im.naturalHeight : im.naturalWidth / ar) / z;
      const sx = (im.naturalWidth - sw) / 2 + p.x * (im.naturalWidth - sw) / 2;
      const sy = (im.naturalHeight - sh) / 2 + p.y * (im.naturalHeight - sh) / 2;
      c.globalAlpha = alfa;
      c.drawImage(im, sx, sy, sw, sh, 0, 0, W, H);
    }

    let pS = 0;
    function pinta(dt) {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const W = Math.round(fix.clientWidth * dpr);
      const H = Math.round(fix.clientHeight * dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; dibuixat = -1; }
      // quant ha avançat el scroll dins de l'entrada: 0 en enganxar-se, 1 en deixar-se anar
      const r = hl.getBoundingClientRect();
      const pr = clamp(-r.top / Math.max(1, r.height - innerHeight));
      const k = 1 - Math.exp(-dt * 8);
      pS += (pr - pS) * k;
      const a = 1 - Math.exp(-dt * 3);
      p.x += (p.tx - p.x) * a;
      p.y += (p.ty - p.y) * a;

      // el pla es mou entre el 3 % i el 90 % del recorregut, endavant i enrere
      const f = suau(rampa(pS, 0.03, 0.9)) * (N - 1);
      const clau = Math.round(f * 20) + Math.round(p.x * 200) * 1000 + Math.round(p.y * 200) * 1000000;
      if (clau !== dibuixat) {
        const im1 = proper(Math.floor(f));
        const im2 = proper(Math.min(N - 1, Math.floor(f) + 1));
        if (im1) {
          posa(im1, 1, W, H);
          if (im2 && im2 !== im1) posa(im2, f - Math.floor(f), W, H);
          c.globalAlpha = 1;
          dibuixat = clau;
        }
      }

      // els tres actes del text: la marca, la quinzena i les xifres
      const v = (nom, x) => fix.style.setProperty(nom, x.toFixed(3));
      v('--a1', 1 - rampa(pS, 0.16, 0.3));
      v('--a2', rampa(pS, 0.34, 0.44) * (1 - rampa(pS, 0.58, 0.68)));
      v('--a3', rampa(pS, 0.72, 0.84));
      v('--pista', 1 - rampa(pS, 0.02, 0.08));
      fix.classList.toggle('final', pS > 0.78);
      if (!comptat && pS > 0.74) { comptat = true; opc.compta(capa); }
    }
    hl.__pinta = pinta; // per provar-la sense que corri el rellotge de la pàgina

    // només es mou mentre es veu
    let id = 0;
    let viu = false;
    let abans = 0;
    const pas = (t) => {
      if (!viu) return;
      const dt = Math.min(0.05, (t - abans) / 1000 || 0.016);
      abans = t;
      pinta(dt);
      id = requestAnimationFrame(pas);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !viu) { viu = true; hl.classList.add('viu'); abans = performance.now(); id = requestAnimationFrame(pas); }
      if (!e.isIntersecting) { viu = false; cancelAnimationFrame(id); }
    });
    io.observe(hl);
    atura = () => { viu = false; cancelAnimationFrame(id); io.disconnect(); };
    return api;
  }

  /**
   * L'entrada «portal». El pla fosc és un SVG amb un forat en forma de X. L'apartat següent és al darrere,
   * enganxat a dalt amb position: sticky (el navegador el manté quiet: cap JavaScript no el mou, i per
   * això no tremola), i el seu contingut creix des del centre mentre el forat s'obre. Quan la X ho
   * cobreix tot, el sticky el deixa anar exactament on és.
   */
  function muntaPortal(zona, cfg, opc) {
    const quieta = !!opc.quiet;
    const RECORREGUT = 1.1; // alçades de pantalla de scroll que dura l'entrada
    /* La X, de mida s (en píxels de pantalla) i centrada a (cx, cy): dotze punts, girats 45°. */
    const R = Math.SQRT1_2;
    function puntsX(cx, cy, mida, k) {
      const a = mida * 0.085 * k; // mig gruix del traç
      const b = (mida / Math.SQRT2 - mida * 0.085) * k; // mitja llargada del braç
      const p = [[a, a], [b, a], [b, -a], [a, -a], [a, -b], [-a, -b], [-a, -a], [-b, -a], [-b, a], [-a, a], [-a, b], [a, b]];
      return 'M' + p.map(([x, y]) => `${(cx + (x - y) * R).toFixed(1)} ${(cy + (x + y) * R).toFixed(1)}`).join('L') + 'Z';
    }
    zona.setAttribute('data-hero', cfg.tipus);
    zona.classList.toggle('hp-viu', !quieta);
    zona.style.setProperty('--recorregut', RECORREGUT);
    // els socis: el de sèrie (Pirineu365) i, si la marca en té, els altres, cadascun amb una X petita al davant
    const socis = [{ src: cfg.soci, nom: cfg.sociNom }, ...(Array.isArray(cfg.socis) ? cfg.socis : [])];
    const logoSoci = (s) => `<img class="hp-logo hp-soci" src="${esc(s.src)}" alt="${esc(s.nom)}">`;
    const per = `<span class="hp-per" role="img" aria-label="i"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${puntsX(50, 50, 100, 1)}"/></svg></span>`;
    zona.innerHTML = `<div class="hp${quieta ? ' quieta' : ''}"><div class="hp-fix">
      <svg class="hp-mascara" aria-hidden="true"><path class="hp-fosc" fill-rule="evenodd"/><path class="hp-x"/></svg>
      <div class="hp-cos">
        <div class="hp-fila"${cfg.marcaAlt ? ` style="--marca-alt:${Number(cfg.marcaAlt)}"` : ''}>
          <img class="hp-logo hp-marca" src="${esc(cfg.marca)}" alt="${esc(cfg.marcaNom)}">
          <span class="hp-forat" role="img" aria-label="amb"></span>
          ${socis.length > 1 ? `<span class="hp-socis">${socis.map(logoSoci).join(per)}</span>` : logoSoci(socis[0])}
        </div>
        <div class="hp-text"></div>
      </div>
      ${quieta ? '' : '<p class="hp-pista" aria-hidden="true"><i></i></p>'}
    </div></div>`;
    const hp = zona.querySelector('.hp');
    const fix = zona.querySelector('.hp-fix');
    const svg = zona.querySelector('.hp-mascara');
    const fosc = zona.querySelector('.hp-fosc');
    const creu = zona.querySelector('.hp-x');
    const cos = zona.querySelector('.hp-cos');
    const forat = zona.querySelector('.hp-forat');
    const capa = zona.querySelector('.hp-text');
    const pista = zona.querySelector('.hp-pista');
    const seg = quieta ? null : zona.nextElementSibling; // l'apartat que es veu a través de la X
    const dins = seg ? seg.firstElementChild : null;
    let espai = null;
    if (seg) {
      seg.classList.add('hp-seg');
      // el lloc que deixa el recorregut: el sticky necessita aquest marge per poder-se quedar quiet
      espai = document.createElement('div');
      espai.className = 'hp-espai';
      espai.setAttribute('aria-hidden', 'true');
      espai.style.height = `${RECORREGUT * 100}vh`;
      seg.after(espai);
    }
    let atura = () => {};

    const rgb = (txt) => (String(txt).match(/[\d.]+/g) || [255, 255, 255]).slice(0, 3).map(Number);
    let desti = [255, 255, 255];
    let mides = '';
    let obert = null;
    let darrer = -1;

    function pinta() {
      const W = fix.clientWidth;
      const H = fix.clientHeight;
      const mida = forat.offsetWidth || 36;
      if (mides !== W + 'x' + H) {
        mides = W + 'x' + H;
        darrer = -1;
        if (seg) { desti = rgb(getComputedStyle(seg).backgroundColor); espai.style.background = getComputedStyle(seg).backgroundColor; }
      }
      const cx = W / 2;
      const cy = H / 2;
      if (quieta) { fosc.setAttribute('d', ''); creu.setAttribute('d', puntsX(cx, cy, mida, 1)); creu.style.fill = '#fff'; return; }

      // quant ha avançat el scroll dins de l'entrada: 0 a dalt de tot, 1 quan l'apartat següent queda lliure.
      // Sense suavitzar: tot surt directament de la posició del scroll, i així no va mai per darrere.
      const r = hp.getBoundingClientRect();
      const pr = clamp(-r.top / Math.max(1, r.height - innerHeight));
      if (Math.abs(pr - darrer) < 0.0002) return;
      darrer = pr;
      const z = suau(rampa(pr, 0.02, 0.97));
      // el zoom és exponencial: cada tram de scroll multiplica la mida, com una càmera que avança
      const kMax = (Math.max(W, H) / (2 * Math.SQRT2 * mida * 0.085)) * 1.12;
      const k = Math.pow(kMax, z);
      const tancat = z >= 1;

      svg.style.display = tancat ? 'none' : '';
      fix.style.pointerEvents = z > 0.85 ? 'none' : '';
      if (!tancat) {
        const x = puntsX(cx, cy, mida, k);
        fosc.setAttribute('d', `M0 0H${W}V${H}H0Z${x}`);
        creu.setAttribute('d', x);
        // del blanc al to de l'apartat següent i, després, transparent: la X passa a ser una finestra
        const c = rampa(z, 0.04, 0.3);
        creu.style.fill = `rgb(${desti.map((d) => Math.round(255 + (d - 255) * c)).join(',')})`;
        creu.style.opacity = (1 - rampa(z, 0.26, 0.56)).toFixed(3);
      }
      // els logotips i el text se'n van cap enfora, com tot el que queda enrere en un travelling
      const oc = 1 - rampa(z, 0.02, 0.2);
      cos.style.opacity = oc.toFixed(3);
      cos.style.visibility = oc > 0 ? '' : 'hidden';
      cos.style.transform = oc > 0 ? `scale(${Math.min(k, 6).toFixed(4)})` : '';
      if (pista) pista.style.opacity = (1 - rampa(pr, 0.01, 0.06)).toFixed(3);

      if (seg) {
        // el contingut de l'apartat següent creix des del centre de la pantalla (on hi ha la X)
        const e = 0.72 + 0.28 * suau(rampa(z, 0.1, 1));
        if (dins) {
          dins.style.transformOrigin = `50% ${(innerHeight / 2 - dins.offsetTop).toFixed(0)}px`;
          dins.style.transform = e > 0.9999 ? '' : `scale(${e.toFixed(4)})`;
          dins.style.opacity = z >= 1 ? '' : rampa(z, 0.14, 0.5).toFixed(3);
        }
        // la barra de dalt no pren els colors de l'apartat següent fins que la X gairebé ho cobreix tot
        const ara = z > 0.86;
        if (ara !== obert) {
          obert = ara;
          seg.toggleAttribute('data-espera', !ara);
          zona.toggleAttribute('data-cobert', ara);
          dispatchEvent(new Event('scroll'));
        }
      }
    }
    hp.__pinta = pinta; // per provar-la sense que corri el rellotge de la pàgina

    const api = {
      cfg,
      /** On acaba l'entrada: el scroll on l'apartat següent queda lliure i al seu lloc. */
      final: () => zona.getBoundingClientRect().top + scrollY + hp.offsetHeight - innerHeight,
      text(html) { capa.innerHTML = html; },
      treu() {
        atura();
        if (seg) { seg.classList.remove('hp-seg'); seg.removeAttribute('data-espera'); }
        if (espai) espai.remove();
        if (dins) { dins.style.transform = ''; dins.style.transformOrigin = ''; dins.style.opacity = ''; }
        zona.classList.remove('hp-viu');
        zona.style.removeProperty('--recorregut');
        zona.removeAttribute('data-cobert');
        zona.removeAttribute('data-hero');
        zona.innerHTML = '';
      },
    };
    pinta();
    if (quieta) {
      const ro = new ResizeObserver(() => pinta());
      ro.observe(fix);
      atura = () => ro.disconnect();
      return api;
    }

    // es pinta a cada fotograma mentre l'entrada es veu (si el scroll no s'ha mogut, no fa res)
    let id = 0;
    let viu = false;
    const pas = () => { if (!viu) return; pinta(); id = requestAnimationFrame(pas); };
    const io = new IntersectionObserver(([en]) => {
      if (en.isIntersecting && !viu) { viu = true; id = requestAnimationFrame(pas); }
      if (!en.isIntersecting) { viu = false; cancelAnimationFrame(id); darrer = -1; pinta(); }
    });
    io.observe(hp);
    const mida = () => { darrer = -1; mides = ''; pinta(); };
    addEventListener('resize', mida);
    atura = () => { viu = false; cancelAnimationFrame(id); io.disconnect(); removeEventListener('resize', mida); };
    return api;
  }

  window.HERO = {
    /** L'entrada de la marca, o null si no en té (llavors la web fa servir la portada de sèrie). */
    de: (marca) => (marca && Object.prototype.hasOwnProperty.call(HEROS, marca) ? HEROS[marca] : null),
    munta,
    /** Dona d'alta l'entrada d'una marca (recursos/heros/<marca>/hero.js). */
    registra: (marca, cfg) => { HEROS[marca] = cfg; },
    portal,
  };
})();
