/* Estat de l'editor: l'esborrany (comu + doc), la versió publicada, el desat automàtic,
   desfer i refer, i la vista prèvia amb la web real. */
(function () {
  const { N, $, $$, avisa } = window.U;
  const ED = (window.ED = {
    marca: new URLSearchParams(location.search).get('marca') || '',
    comu: null, doc: null, publicat: null, versions: [], config: {}, eines: {}, marques: [],
    pantalla: 'quinzena', sel: { oberts: new Set() }, processant: 0, vius: [],
  });

  /* ---------- servidor ---------- */
  ED.api = async function (metode, ruta, cos, extra = '') {
    const cru = cos instanceof Blob || typeof cos === 'string';
    const r = await fetch(`/api/${ruta}?marca=${encodeURIComponent(ED.marca)}${extra}`, {
      method: metode,
      body: cos == null ? undefined : cru ? cos : JSON.stringify(cos),
      headers: cos == null ? {} : { 'Content-Type': cos instanceof Blob ? 'application/octet-stream' : 'application/json' },
    });
    const x = (r.headers.get('content-type') || '').includes('json') ? await r.json() : await r.blob();
    if (!r.ok) throw Object.assign(new Error((x && x.error) || 'El servidor no respon.'), { dades: x, estat: r.status });
    return x;
  };

  /* ---------- derivats (es recalculen a cada canvi) ---------- */
  let cau = {};
  const memo = (k, f) => (k in cau ? cau[k] : (cau[k] = f()));
  ED.idx = (id) => ED.comu.quinzenes.findIndex((q) => q.id === id);
  ED.q = () => ED.comu.quinzenes[Math.max(0, ED.idx(ED.doc.quinzena))];
  /** El document tal com es publicaria ara. */
  ED.D = () => memo('D', () => N.publicable(ED.comu, ED.doc));
  /** El mateix model que fa servir la web: les xifres de l'editor surten del mateix codi. */
  ED.model = () => memo('model', () => { try { return window.creaModel(ED.D()); } catch (e) { console.error(e); return null; } });
  ED.revisio = () => memo('revisio', () => N.revisa(ED.comu, ED.doc, ED.publicat && ED.publicat.font));
  ED.Dpublicat = () => memo('Dpub', () => (ED.publicat ? N.publicable(ED.publicat.font.comu, ED.publicat.font.doc) : null));
  ED.canvisWeb = () => memo('canvis', () => N.canvis(ED.Dpublicat(), ED.D()));
  ED.hiHaCanvis = () => !ED.publicat || !N.igual(ED.Dpublicat(), ED.D());
  /** Quinzena publicada (índex al calendari) o -1. */
  ED.Mpublicat = () => (ED.publicat ? ED.idx(ED.publicat.font.doc.quinzena) : -1);

  /* ---------- desfer i refer ---------- */
  let hist = [];
  let pos = -1;
  let rFita = 0;
  const foto = () => JSON.stringify({ comu: ED.comu, doc: ED.doc });
  function fita() {
    clearTimeout(rFita);
    rFita = 0;
    const f = foto();
    if (hist[pos] === f) return;
    hist = hist.slice(0, pos + 1);
    hist.push(f);
    if (hist.length > 100) hist.shift();
    pos = hist.length - 1;
    botons();
  }
  function botons() {
    $('#desfes').disabled = pos <= 0 && !rFita;
    $('#refes').disabled = pos >= hist.length - 1;
  }
  function restaura() {
    const x = JSON.parse(hist[pos]);
    ED.comu = x.comu;
    ED.doc = x.doc;
    cau = {};
    botons();
    ED.pinta();
    programaDesat();
    vista.envia();
    insignies();
  }
  ED.desfes = () => { if (rFita) fita(); if (pos > 0) { pos--; restaura(); avisa('Canvi desfet.'); } };
  ED.refes = () => { if (pos < hist.length - 1) { pos++; restaura(); avisa('Canvi refet.'); } };

  /* ---------- desat automàtic de l'esborrany ---------- */
  let rDesat = 0;
  let desant = false;
  let brut = false;
  let darrer = '';
  function estatDesat(text, classe) {
    const el = $('#estat-desat');
    el.textContent = text;
    el.className = `estat-desat ${classe || ''}`;
  }
  function programaDesat() {
    brut = true;
    estatDesat('Desant l’esborrany…');
    clearTimeout(rDesat);
    rDesat = setTimeout(desa, ED.esperaDesat || 800);
  }
  async function desa() {
    if (desant) return programaDesat();
    desant = true;
    const cos = foto();
    try {
      const r = await ED.api('PUT', 'esborrany', cos);
      darrer = r.desat;
      brut = foto() !== cos;
      if (brut) programaDesat();
      else estatDesat(`Esborrany desat a les ${new Date(darrer).toLocaleTimeString('ca', { hour: '2-digit', minute: '2-digit' })}${ED.hiHaCanvis() ? ' · amb canvis sense publicar' : ' · igual que la versió publicada'}`, ED.hiHaCanvis() ? 'pendent' : 'net');
    } catch (e) {
      const detall = e.dades && e.dades.errors && e.dades.errors[0] ? ` (${e.dades.errors[0]})` : '';
      estatDesat(`No s’ha pogut desar l’esborrany: ${e.message}${detall} Es tornarà a provar.`, 'error');
      clearTimeout(rDesat);
      rDesat = setTimeout(desa, 5000);
    } finally {
      desant = false;
    }
  }
  /** Desa ara mateix i espera (abans de publicar). */
  ED.desaAra = async () => {
    clearTimeout(rDesat);
    while (desant) await new Promise((r) => setTimeout(r, 80));
    await desa();
    if (brut) throw new Error('No s’ha pogut desar l’esborrany.');
  };
  window.addEventListener('beforeunload', (ev) => { if (brut || desant || ED.processant) { ev.preventDefault(); ev.returnValue = ''; } });

  /* ---------- cada canvi ---------- */
  let rInsignies = 0;
  function insignies() {
    const r = ED.revisio();
    const b = r.filter((x) => x.nivell === 'bloqueja').length;
    const a = r.filter((x) => x.nivell === 'avisa').length;
    const el = $('#insignia-publicar');
    el.textContent = b ? String(b) : a ? String(a) : ED.hiHaCanvis() ? '•' : '';
    el.className = `insignia ${b ? 'bloqueja' : a ? 'avisa' : 'canvis'}`;
    el.title = b ? `${b} punts impedeixen publicar` : a ? `${a} avisos` : ED.hiHaCanvis() ? 'Hi ha canvis sense publicar' : '';
    // el camí cap a «Publicar», a la capçalera: només hi és quan hi ha canvis que el client encara no veu
    const cp = $('#cap-publica');
    if (cp) cp.hidden = !ED.hiHaCanvis();
    const pestanya = $('#tasques [data-p="publicar"]');
    if (pestanya) pestanya.classList.toggle('pendent', ED.hiHaCanvis());
  }
  ED.insignies = insignies;
  /** Es crida després de qualsevol canvi a ED.comu o ED.doc. */
  ED.canvi = function () {
    cau = {};
    clearTimeout(rFita);
    rFita = setTimeout(fita, 600);
    botons();
    programaDesat();
    vista.programa();
    clearTimeout(rInsignies);
    rInsignies = setTimeout(() => { insignies(); ED.refresca(); }, 250);
  };
  /** Torna a calcular els blocs de xifres i avisos de la pantalla (no toca les caselles). */
  ED.refresca = () => { for (const f of ED.vius) { try { f(); } catch (e) { console.error(e); } } };
  /** A quina quinzena del calendari cau una data. */
  ED.qDe = (d) => N.quinzenaDe(ED.comu.quinzenes, d);
  /** Substitueix l'estat sencer (després de publicar, recuperar o carregar). */
  ED.posa = function (x) {
    for (const k of ['comu', 'doc', 'publicat', 'versions', 'config', 'eines', 'marques', 'marca']) if (x[k] !== undefined) ED[k] = x[k];
    cau = {};
  };
  ED.reinicia = function () { hist = []; pos = -1; fita(); brut = false; estatDesat(ED.hiHaCanvis() ? 'Esborrany desat · amb canvis sense publicar' : 'Esborrany desat · igual que la versió publicada', ED.hiHaCanvis() ? 'pendent' : 'net'); insignies(); };

  /* ---------- vista prèvia: la web real amb l'esborrany ----------
     web → editor   { tipus: 'quadern:llesta' }  i  { tipus: 'quadern:edita', ves } (s'ha clicat un tros de la web)
     editor → web   { tipus: 'quadern:dades', dades }  i  { tipus: 'quadern:ves', seccio, estacio, accio, part, seguint, quiet }
     L'editor i la web van lligats en els dos sentits: la web marca el tros que l'editor té al davant
     (el bloc on s'ha baixat o la casella on s'escriu) i un clic a la web porta al camp on es canvia allò. */
  const AMPLADA = 1440;
  /* A «Aquesta quinzena», quin tros de la portada o de la llista és cada casella (data-f). */
  const PARTS = { titular: 'titular', text: 'text', portada: 'portada', 'portada-foto': 'foto', 'portada-x': 'foto', 'portada-y': 'foto', 'portada-xifres': 'xifres', accions: 'llista',
    periode: 'periode', 'bloc-activacio': 'bloc-activacio', 'bloc-comunicacio': 'bloc-comunicacio' };
  const clau = (on) => (on ? [on.accio || '', on.part || '', on.seccio || '', on.estacio || ''].join('|') : '');
  const vista = (ED.vista = {
    frame: null, llest: false, finestra: null, finestraLlesta: false, r: 0, on: null, vist: '', calla: 0,
    munta() {
      const marc = $('#vista-marc');
      this.frame = U.h('iframe', { title: 'Vista prèvia de la web del client', src: '../index.html?vista-previa' });
      marc.replaceChildren(this.frame);
      this.llest = false;
      this.escala();
      new ResizeObserver(() => this.escala()).observe(marc);
      this.segueix();
    },
    escala() {
      const marc = $('#vista-marc');
      const e = Math.min(1, (marc.clientWidth || AMPLADA) / AMPLADA);
      marc.style.setProperty('--escala', String(e));
      marc.style.setProperty('--alt', `${(marc.clientHeight || 800) / e}px`);
    },
    destins() {
      return [this.frame && this.llest ? this.frame.contentWindow : null, this.finestra && !this.finestra.closed && this.finestraLlesta ? this.finestra : null].filter(Boolean);
    },
    envia(desti) {
      let dades;
      try { dades = ED.D(); } catch (e) { return; }
      // fotografies que encara no són a la web (s'acaben de pujar): la vista prèvia les ensenya des del navegador
      if (ED.media && ED.media.size) dades = JSON.parse(JSON.stringify(dades), (k, v) => (typeof v === 'string' && ED.media.has(v) ? ED.media.get(v) : v));
      const q = ED.q();
      $('#vista-quinzena').textContent = q && N.esData(q.inici) && N.esData(q.fi) ? `quinzena ${N.nomQuinzena(q)}` : '';
      for (const w of desti ? [desti] : this.destins()) w.postMessage({ tipus: 'quadern:dades', dades }, location.origin);
    },
    programa() { clearTimeout(this.r); this.r = setTimeout(() => this.envia(), 250); },
    /** Porta la vista prèvia a l'apartat que s'està editant. Mentre s'atén un clic fet a la web (calla)
        no s'envia res: la web ja és on toca. «com» hi afegeix seguint (només es mou si no es veu) o quiet (no es mou). */
    ves(on, com) {
      if (!on) return;
      this.on = on;
      this.vist = clau(on);
      if (!com && performance.now() < this.calla) return;
      for (const w of this.destins()) w.postMessage({ tipus: 'quadern:ves', ...on, ...com }, location.origin);
    },
    /** El tros de la web que correspon a un element de «Aquesta quinzena»: es mira la casella i, si no en té, el bloc. */
    desti(el) {
      for (let x = el; x && x.id !== 'pantalla'; x = x.parentElement) {
        const f = x.dataset ? x.dataset.f : '';
        if (!f) continue;
        if (PARTS[f]) return { part: PARTS[f] };
        const a = /^(?:a|valor)-(.+)$/.exec(f);
        if (a) return { accio: a[1] };
        if (/^fet-[0-9]+$/.test(f)) return { part: 'xifres' };
        if (/^g-/.test(f) && x.matches('section.est')) return { seccio: f };
        if (f === 'visites' || f === 'estacions-q' || /^(?:visites|acumulat|diesOberts|km|pistes|est-q)-/.test(f)) return { seccio: 'estacions' };
      }
      return null;
    },
    /** Marca a l'editor el bloc que la vista prèvia ensenya (el mateix requadre blau a banda i banda). */
    assenyala(el) {
      const bloc = el && el.closest ? el.closest('section.est, section.bloc') : null;
      for (const x of $$('#pantalla .ara')) if (x !== bloc) x.classList.remove('ara');
      if (bloc) bloc.classList.add('ara');
    },
    /** El bloc que es té al davant a «Aquesta quinzena»: el primer que encara no ha passat de llarg per dalt
        (sota l'índex d'estacions, quan hi és enganxat). L'índex d'estacions marca el mateix. */
    blocAlDavant() {
      const pant = $('#pantalla');
      const pr = pant.getBoundingClientRect();
      const index = $('.est-index', pant);
      const ir = index ? index.getBoundingClientRect() : null;
      const ratlla = (ir ? Math.max(pr.top, Math.min(ir.bottom, pr.top + ir.height)) : pr.top) + 48;
      const blocs = $$('[data-f="portada"], [data-f="periode"], .accions-q > section.est, [data-f^="bloc-"], [data-f="visites"], [data-f="estacions-q"]', pant);
      const el = blocs.find((b) => b.getBoundingClientRect().bottom > ratlla);
      return el && el.getBoundingClientRect().top < pr.bottom ? el : null;
    },
    /** Què es té al davant: la casella on s'és o, si no, el bloc on s'ha baixat. */
    alDavant(origen) {
      if (ED.pantalla !== 'quinzena' || performance.now() < this.calla) return;
      const pant = $('#pantalla');
      const el = origen && pant.contains(origen) ? origen : this.blocAlDavant();
      const on = el && this.desti(el);
      if (!on) return;
      this.assenyala(el);
      if (clau(on) !== this.vist) this.ves(on, { seguint: true });
    },
    segueix() {
      const pant = $('#pantalla');
      let r = 0;
      const mira = (ms) => { clearTimeout(r); r = setTimeout(() => this.alDavant(), ms); };
      pant.addEventListener('scroll', () => mira(140), { passive: true });
      pant.addEventListener('focusin', (ev) => { clearTimeout(r); this.alDavant(ev.target); });
      // cada vegada que la pantalla es torna a pintar es perd la marca: es torna a mirar
      new MutationObserver(() => mira(60)).observe(pant, { childList: true });
    },
    /** S'ha clicat un tros de la web: l'editor va a la pantalla i al camp on es canvia, sense moure la web. */
    edita(v) {
      if (!v || typeof v.p !== 'string' || (v.camp != null && !/^[A-Za-z0-9_-]+$/.test(v.camp))) return;
      // a «Configuració» es mira la web per veure com queda un text: clicar-hi no ha de treure de la pantalla
      if (ED.pantalla === 'textos') return;
      this.calla = performance.now() + 900;
      if (/^portada-/.test(v.camp || '')) ED.sel.oberts.add(v.camp);
      // des de la fitxa d'una acció, clicar-ne una altra a la web obre la fitxa d'aquella
      const on = v.accio && ED.pantalla === 'accions' ? { p: 'accions', id: v.accio } : { p: v.p, camp: v.camp, k: v.k, q: v.q };
      ED.ves(on);
      const el = on.camp ? $(`#pantalla [data-f="${on.camp}"]`) : null;
      // el bloc d'una estació es deixa a dalt, sota l'índex, com quan s'hi va des de l'índex: així l'índex marca el mateix
      const bloc = el ? el.closest('.accions-q > section.est') : null;
      if (bloc) {
        const pant = $('#pantalla');
        const index = $('.est-index', pant);
        pant.scrollTop += bloc.getBoundingClientRect().top - pant.getBoundingClientRect().top - (index ? index.offsetHeight : 0) - 6;
      }
      const tros = on.p === 'accions' ? { accio: on.id } : on.p === 'marca' ? { seccio: 'presencia', estacio: on.k } : el ? this.desti(el) : null;
      if (el) this.assenyala(el);
      if (tros) this.ves(tros, { seguint: true, quiet: true });
    },
    obrePestanya() {
      this.finestraLlesta = false;
      this.finestra = window.open('../index.html?vista-previa', 'quinzenal-vista');
    },
  });
  window.addEventListener('message', (ev) => {
    if (ev.origin !== location.origin || !ev.data) return;
    const delMarc = vista.frame && ev.source === vista.frame.contentWindow;
    const dePestanya = vista.finestra && ev.source === vista.finestra;
    if (!delMarc && !dePestanya) return;
    if (ev.data.tipus === 'quadern:edita') { if (delMarc) vista.edita(ev.data.ves); return; }
    if (ev.data.tipus !== 'quadern:llesta') return;
    if (delMarc) vista.llest = true; else vista.finestraLlesta = true;
    vista.envia(ev.source);
    if (vista.on) setTimeout(() => ev.source.postMessage({ tipus: 'quadern:ves', ...vista.on }, location.origin), 150);
  });
})();
