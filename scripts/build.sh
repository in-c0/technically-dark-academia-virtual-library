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
# 2) v2 at the root
mkdir -p dist/assets
cp index.html app.css app.js hero.js world.js _headers dist/
cp -r data dist/ && cp -r assets/env dist/assets/ && cp -r content dist/
mv dist-classic dist/classic
echo "built dist/ with $(du -sh dist | cut -f1)"
