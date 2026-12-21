/* Mode de demostració: quan l'editor s'obre des d'un allotjament estàtic (sense el servidor local),
   llegeix les dades de mostra dels fitxers i desa els canvis només en aquest navegador.
   Publicar i tornar enrere funcionen dins del navegador; la web pública no canvia i no es poden pujar fitxers.
   Amb el servidor local (eines/servidor.mjs) aquest fitxer no fa res. */
(function () {
  const N = window.NUCLI;
  const real = ED.api;
  let demo = null; // null: encara no se sap
  let base = null; // { comu, doc, versions: [versió sencera], actual, activada }
  // Clau pròpia: la demostració de la versió completa pot viure al mateix domini i no han de compartir canvis.
  const clau = () => `quinzenal-demo:${ED.marca}`;
  const copia = (x) => JSON.parse(JSON.stringify(x));
  const llegeix = async (ruta) => { const r = await fetch(ruta, { cache: 'no-store' }); if (!r.ok) throw new Error(ruta); return r.json(); };
  const error = (text, estat, dades) => Object.assign(new Error(text), { estat, dades: { error: text, ...dades } });

  let ple = false;
  function desa() {
    try { localStorage.setItem(clau(), JSON.stringify(base)); ple = false; } catch {
      // sense emmagatzematge o ple (fotografies): els canvis duren fins que es tanca la pestanya
      if (!ple && window.U) U.avisa('La demostració ja no pot desar més en aquest navegador: el que facis ara es perdrà en tancar la pestanya.', true);
      ple = true;
    }
  }
  const aDades = (blob) => new Promise((resol, falla) => { const r = new FileReader(); r.onload = () => resol(r.result); r.onerror = () => falla(r.error); r.readAsDataURL(blob); });
  const versions = () => base.versions
    .map((v) => ({ id: v.id, quan: v.quan, quinzena: v.quinzena, resum: v.resum, actual: v.id === base.actual }))
    .sort((a, b) => b.id.localeCompare(a.id));
  function publicat() {
    const v = base.versions.find((x) => x.id === base.actual);
    return v ? { versio: v.id, quan: v.quan, activada: base.activada, font: v.font } : null;
  }

  async function carrega() {
    const config = await llegeix('../dades/config.json').catch(() => ({}));
    if (!ED.marca) ED.marca = config.marcaPrincipal || 'nescafe';
    const dir = `../dades/marques/${ED.marca}`;
    const [comu, doc] = await Promise.all([llegeix('../dades/comu.json'), llegeix(`${dir}/esborrany.json`)]);
    const pub = await llegeix(`${dir}/publicat.json`).catch(() => null);
    const v = pub ? await llegeix(`${dir}/versions/${pub.versio}.json`).catch(() => null) : null;
    const inici = { origen: v ? v.id : '', comu, doc, versions: v ? [v] : [], actual: v ? v.id : '', activada: pub ? pub.activada : '' };
    let desat = null;
    try { desat = JSON.parse(localStorage.getItem(clau()) || 'null'); } catch { /* es torna a començar */ }
    // Si la mostra publicada ha canviat des de l'última visita, es torna a començar des de la nova.
    base = desat && desat.origen === inici.origen && !N.valida(desat.comu, desat.doc).length ? desat : inici;
  }

  function franja() {
    const torna = U.h('button', { type: 'button' }, 'Torna a començar');
    torna.addEventListener('click', () => { try { localStorage.removeItem(clau()); } catch { /* res a esborrar */ } location.reload(); });
    document.body.prepend(U.h('p.demo', U.h('b', 'Demostració.'), ' Pots tocar-ho tot, també pujar fotografies i captures: els canvis es desen només en aquest navegador i la web pública no canvia. ', torna));
  }

  async function fingeix(metode, ruta, cos, extra) {
    const q = new URLSearchParams(extra || '');
    if (ruta === 'estat') {
      return { marca: ED.marca, marques: ED.marquesDelPM(ED.marca, base.doc.marca.nom, (id) => `?marca=${encodeURIComponent(id)}`), comu: copia(base.comu), doc: copia(base.doc), errors: N.valida(base.comu, base.doc),
        publicat: publicat(), versions: versions(), eines: { ffmpeg: false, sips: false }, config: { principal: true, puja: false, sortida: 'només en aquest navegador (demostració)' } };
    }
    if (ruta === 'esborrany') {
      if (typeof cos === 'string') cos = JSON.parse(cos);
      const errors = N.valida(cos.comu, cos.doc);
      if (errors.length) throw error('No s’ha desat: les dades no tenen el format esperat.', 400, { errors });
      base.comu = copia(cos.comu); base.doc = copia(cos.doc); desa();
      return { desat: new Date().toISOString() };
    }
    if (ruta === 'publica') {
      const pub = publicat();
      const bloqueja = N.revisa(base.comu, base.doc, pub && pub.font).filter((x) => x.nivell === 'bloqueja');
      if (bloqueja.length) throw error('Hi ha punts que impedeixen publicar.', 409, { bloqueja: bloqueja.map((x) => x.text) });
      const dades = N.publicable(base.comu, base.doc);
      const abans = pub ? N.publicable(pub.font.comu, pub.font.doc) : null;
      if (abans && N.igual(abans, dades)) throw error('No hi ha cap canvi respecte de la versió publicada.', 409);
      const ara = new Date();
      const id = ara.toISOString().slice(0, 19).replace(/:/g, '-');
      const v = { id, quan: ara.toISOString(), quinzena: base.doc.quinzena, resum: N.canvis(abans, dades), dades, font: { comu: copia(base.comu), doc: copia(base.doc) } };
      base.versions.push(v); base.actual = id; base.activada = ara.toISOString(); desa();
      return { versio: id, falten: [], resum: v.resum, publicat: publicat(), versions: versions() };
    }
    if (ruta === 'versio') { // una versió publicada sencera, per mirar-la (vista ràpida de «Publicar»)
      const v = base.versions.find((x) => x.id === q.get('versio'));
      if (!v) throw error('No trobo aquesta versió.', 404);
      return copia({ id: v.id, quan: v.quan, quinzena: v.quinzena, resum: v.resum, font: v.font });
    }
    if (ruta === 'recupera') {
      const v = base.versions.find((x) => x.id === q.get('versio'));
      if (!v) throw error('No trobo aquesta versió.', 404);
      base.actual = v.id; base.activada = new Date().toISOString();
      let esborrany = null;
      if (q.get('esborrany') === '1') { base.comu = copia(v.font.comu); base.doc = copia(v.font.doc); esborrany = copia(v.font); }
      desa();
      return { versio: v.id, falten: [], esborrany, publicat: publicat(), versions: versions() };
    }
    // Fotografies i captures: es desen dins del navegador (ja reduïdes per l'editor). Vídeos i HEIC, no.
    if (ruta === 'fitxer' && cos instanceof Blob) {
      if (cos.size > 1.5e6) throw error('A la demostració, cada fotografia ha de fer menys d’1,5 MB un cop reduïda.', 400);
      return { src: await aDades(cos), mida: cos.size };
    }
    throw error('A la demostració només es poden pujar fotografies (JPEG, PNG o WebP). Amb l’editor instal·lat a l’ordinador, també vídeos i HEIC.', 400);
  }

  ED.api = async function (metode, ruta, cos, extra = '') {
    if (demo === null) {
      try { const x = await real(metode, ruta, cos, extra); demo = false; return x; } catch (e) {
        // Només és demostració si no hi ha servidor i els fitxers de dades es poden llegir (el servidor local no els serveix).
        try { await carrega(); } catch { throw e; }
        demo = true; ED.demo = true; franja();
      }
    }
    return demo ? fingeix(metode, ruta, cos, extra) : real(metode, ruta, cos, extra);
  };
})();
