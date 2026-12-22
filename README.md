# Seguiment de patrocini · webs per marca

Webs del seguiment quinzenal de cada marca a les estacions d'FGC, servides amb Cloudflare Pages a https://linereports.cloud (build: `bash eines/construeix.sh`, sortida `dist`).
**Les dades són de mostra.**

| Marca | Adreça |
|---|---|
| Nescafé | https://linereports.cloud/nescafe/ |
| ISDIN | https://linereports.cloud/isdin/ |
| EBRO | https://linereports.cloud/ebro/ |

## Estructura

Cada marca és una carpeta tancada i completa: es pot servir sola, moure a un altre repositori o posar sota un
domini propi sense tocar les altres.

```
<marca>/
  index.html              la web
  css/  js/               el codi (una còpia per marca: el comú és igual a totes)
  js/dades.js             les dades publicades de la marca
  recursos/
    marques/              logotips de la marca
    heros/<marca>/        l'entrada de la marca (hero.js) i els seus dibuixos
    media/<marca>/        fotografies i vídeos de les accions
    estacions/ terreny/   mapes i fitxes d'estació (comuns d'FGC)
    fonts/
```

Cap carpeta porta fitxers ni mencions d'una altra marca. L'arrel no enllaça cap marca.

## Anàlisi de patrocini (OLAF)

https://linereports.cloud/patrocini_analysis/ és el visor de referències de patrocini en estacions d'esquí. No és una
marca: no té editor ni dades de seguiment, i cap altra pàgina l'enllaça.

- **D'on surt**: del repositori `linesports/manual-estil-ski-resorts`. No s'edita aquí; es canvia allà i se'n torna a
  copiar la carpeta (`index.html`, els `.js` i `.css` de l'arrel, `vendor/` i la media lleugera).
- **Media lleugera** (portades, escenes, avatars, sectors, mapes): és aquí, a `patrocini_analysis/media/`.
- **Vídeos i imatges d'evidència** (uns 840 MB): no es copien. `_redirects` els porta al GitHub Pages del repositori
  d'origen. Les publicacions de marques venen dels repositoris `manual-estil-ski-resorts-media` (i `-2` a `-5`). Si es
  tanca algun d'aquests webs, la seva media deixa de veure's.
- **Vídeo de capçalera nou**: cal afegir-ne la línia a `_redirects`.

## D'on surt

No s'edita aquí. Les webs les genera l'editor del seguiment (`10_seguiment_quinzenal/` al repositori privat)
quan es publica una versió, a `sortida/<marca>/`, i `eines/puja-github.sh <marca>` en copia la carpeta aquí i
la puja. Cada pujada només toca la carpeta de la marca.

## Més endavant

- **Editor per marca**: anirà a `<marca>/editor/`, amb les dades de la marca a `<marca>/dades/`. L'editor ja
  llegeix el codi i les dades amb camins relatius (`../js/`, `../dades/`), així que hi encaixa; caldrà que
  només ofereixi la marca de la seva carpeta.
- **Pujar des de l'editor**: posar `sh ../../eines/puja-github.sh` com a `desplegament.ordre` a
  `dades/config.json` activa el botó de pujar.
- **Domini propi i repositori privat**: un domini (o un per marca) pot apuntar a aquestes carpetes. Pages en un
  repositori privat demana un pla de pagament, i la web continua sent pública encara que el repositori no ho
  sigui. Per tancar-la amb accés cal un allotjament que llegeixi de GitHub i demani entrar (les carpetes
  serveixen tal com són).
