/* Entrada de Nescafé: el format «portal» (js/hero.js). Només es publica a la web de Nescafé.
   El logotip en blanc surt del vector de l'informe final 25/26 (el PNG de marca fa 202 px i s'hi veia borrós).
   La frontera de Suports actius (des del 10/12): el stick de 3 en 1 en traçat al 50 %, repetit al llarg de tot
   l'ample i quiet, partit per l'eix llarg (marquee.svg, en vw). Caixa i dibuix en % de l'ample de la pantalla
   (app.js, frontera); `aire` és l'espai fins al títol de Suports actius. */
window.HERO.registra('nescafe', window.HERO.portal('nescafe', {
  marca: 'recursos/heros/nescafe/nescafe.svg',
  marcaNom: 'Nescafé',
  morro: {
    src: 'recursos/heros/nescafe/marquee.svg',
    proporcio: 7.8318 / 100,
    caixa: { x: 0, ample: 100, dalt: 3.9159, baix: 3.9159 },
    dibuix: { ample: 100, x: 50, y: 0, cx: 0.5, cy: 0.5 },
    aire: 1.533,
  },
}));
