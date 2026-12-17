#!/bin/sh
# quick dev build: keeps existing models/sounds unless asked
cd "$(dirname "$0")/.." && mkdir -p dist
[ "$1" = all ] && node sculpt/bake.mjs --out dist/models.bin | tail -1
[ -f dist/models.bin ] || node sculpt/bake.mjs --out dist/models.bin | tail -1
[ -f dist/sounds.bin ] || node audio/bake.mjs dist/sounds.bin | tail -1
node tools/bundle.mjs --dev && cp public/* dist/
