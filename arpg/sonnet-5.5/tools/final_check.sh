#!/usr/bin/env bash
# Simulates the judge: clean copy -> ./build -> ./run -> bots (4, then 40) -> basic HTTP checks.
set -euo pipefail
SRC="$(cd "$(dirname "$0")/.." && pwd)"
DST="${1:-/tmp/candlewick_final_check}"
PORT="${2:-8190}"
rm -rf "$DST" && mkdir -p "$DST"
(cd "$SRC" && tar --exclude=./node_modules --exclude=./dist --exclude=./data --exclude=./dist.tmp -cf - .) | tar -xf - -C "$DST"
cd "$DST"
./build > build.log 2>&1 && echo "build ok"
./run --port "$PORT" > run.log 2>&1 &
RUNPID=$!
trap 'kill $RUNPID 2>/dev/null || true' EXIT
for i in $(seq 1 30); do curl -sf "http://127.0.0.1:$PORT/healthz" >/dev/null && break; sleep 0.3; done
echo "root: $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:$PORT/)  game.js: $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:$PORT/game.js)"
echo "bots x4:";  ./bots --port "$PORT" --count 4  --seconds 30
echo "bots x40:"; ./bots --port "$PORT" --count 40 --seconds 40
curl -s "http://127.0.0.1:$PORT/healthz"; echo
