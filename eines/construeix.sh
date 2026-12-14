#!/usr/bin/env bash
# Prepara el que Cloudflare Pages publica: NOMÉS la web i els editors, a dist/.
# Tot el que no es copia aquí (functions/, eines/, .github/, README, captures/) no es pot llegir des de la web.
# A Cloudflare Pages: Build command «bash eines/construeix.sh», Build output directory «dist».
# functions/ es queda a l'arrel: Pages la compila com a servidor (/api/*), no la serveix com a fitxer.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist
mkdir dist
cp index.html 404.html robots.txt _headers dist/
for marca in nescafe isdin ebro; do cp -R "$marca" dist/; done
find dist -name .DS_Store -delete
echo "dist/: $(find dist -type f | wc -l | tr -d ' ') fitxers"
