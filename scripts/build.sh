#!/usr/bin/env bash
# Cloudflare Pages build (Git integration). Pulls fresh shelves, then copies the static site to dist/.
# If the data pull fails or collapses, scripts/build-data.mjs keeps the committed snapshot.
set -euo pipefail
# Each data step has a hard wall-clock cap so the Pages build (20 min limit) always finishes with the committed data.
timeout 420 node scripts/build-data.mjs || echo "data refresh skipped; using committed snapshot"
TDA_V3_BUDGET_MS=300000 timeout 400 node scripts/build-data3.mjs || echo "v3 data refresh skipped; using committed data/v3.json"
# 1) the source-led directory app (bookstore/library directories, My study) → /classic/
rm -rf dist dist-classic
npm ci --no-audit --no-fund --silent && node scripts/build-site.mjs && mv dist dist-classic
sed -i 's#<base href="/">#<base href="/classic/">#' dist-classic/index.html
# 2) v3 room at the root (React + Vite; GSAP, Lenis, React Bits)
node scripts/build-room-data.mjs
(cd room && npm ci --no-audit --no-fund --silent && npx vite build --logLevel warn)
mkdir -p dist && cp -r room/dist/. dist/ && cp _headers dist/
# 3) v2 kept at /v2/ (its globe is the Living World behind the room's window)
mkdir -p dist/v2/assets
cp index.html app.css app.js hero.js world.js dist/v2/
cp -r data dist/v2/ && cp -r assets/env dist/v2/assets/ && cp -r content dist/v2/
mv dist-classic dist/classic
echo "built dist/ with $(du -sh dist | cut -f1)"
