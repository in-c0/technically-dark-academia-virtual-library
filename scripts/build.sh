#!/usr/bin/env bash
# Cloudflare Pages build (Git integration). Pulls fresh shelves, then copies the static site to dist/.
# If the data pull fails or collapses, scripts/build-data.mjs keeps the committed snapshot.
set -euo pipefail
node scripts/build-data.mjs || echo "data refresh skipped; using committed snapshot"
rm -rf dist && mkdir -p dist/assets
cp index.html app.css app.js hero.js world.js _headers dist/ 2>/dev/null || cp index.html app.css app.js hero.js world.js dist/
cp -r data dist/ && cp -r assets/env dist/assets/ && cp -r content dist/ && cp -r legacy dist/
echo "built dist/ with $(du -sh dist | cut -f1)"
