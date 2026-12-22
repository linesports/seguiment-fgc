/* Entrada d'ISDIN: el format «portal» (js/hero.js). Només es publica a la web d'ISDIN.
   La frontera de Suports actius (des del 10/12): l'ampolla de Fotoprotector FusionWater MAGIC en traçat al 65 %,
   totes amb el tap a la dreta i sense logotip, repetida al llarg de tot l'ample i quieta, partida per la
   frontera (marquee.svg, en vw). `aire` és l'espai fins al títol de Suports actius.
   Des del 22/12 la meitat de sota de la frontera (sobre el taronja) va en blanc (`colorBaix`), a petició d'en Marc.
   Des del 22/12 la portada és ISDIN × Pirineu365 × Grandvalira: ISDIN també patrocina Grandvalira (Andorra).
   - isdin.svg: el logotip oficial que va enviar la PM (LogoISDIN_FOTO_blanco_naranjas), blanc amb el quadre
     taronja fosc, pensat per a fons taronja. Porta el lema a sota i per això va més alt (marcaAlt).
   - grandvalira.svg: el logotip oficial (Grandvalira_azul.svg) en un sol color, blanc, com el de Pirineu365. */
window.HERO.registra('isdin', window.HERO.portal('isdin', {
  marca: 'recursos/heros/isdin/isdin.svg',
  marcaNom: 'ISDIN',
  marcaAlt: 1.55,
  socis: [{ src: 'recursos/heros/isdin/grandvalira.svg', nom: 'Grandvalira' }],
  morro: {
    src: 'recursos/heros/isdin/marquee.svg',
    proporcio: 10.5563 / 100,
    caixa: { x: 0, ample: 100, dalt: 5.2782, baix: 5.2782 },
    dibuix: { ample: 100, x: 50, y: 0, cx: 0.5, cy: 0.5 },
    aire: 1.489,
    colorBaix: '#fff',
  },
}));
