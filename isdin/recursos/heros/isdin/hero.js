/* Entrada d'ISDIN: el format «portal» (js/hero.js). Només es publica a la web d'ISDIN.
   La frontera de Suports actius (des del 10/12): l'ampolla de Fotoprotector FusionWater MAGIC en traçat al 65 %,
   totes amb el tap a la dreta i sense logotip, repetida al llarg de tot l'ample i quieta, partida per la
   frontera (marquee.svg, en vw). `aire` és l'espai fins al títol de Suports actius. */
window.HERO.registra('isdin', window.HERO.portal('isdin', {
  marca: 'recursos/marques/isdin.svg',
  marcaNom: 'ISDIN',
  morro: {
    src: 'recursos/heros/isdin/marquee.svg',
    proporcio: 10.5563 / 100,
    caixa: { x: 0, ample: 100, dalt: 5.2782, baix: 5.2782 },
    dibuix: { ample: 100, x: 50, y: 0, cx: 0.5, cy: 0.5 },
    aire: 1.489,
  },
}));
