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
