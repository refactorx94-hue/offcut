#!/usr/bin/env bash
# Builds, serves the build, runs the editor checks, then (optionally) the landing page scroll checkpoints.
# Vite allows one preview per project. If one is already running, point at it: BASE=http://localhost:4180 bash scripts/check.sh all
set -e
npm run build > build.log 2>&1 || { tail -30 build.log; exit 1; }; rm -f build.log
if [ -z "$BASE" ]; then
  BASE=http://localhost:4173
  node node_modules/vite/bin/vite.js preview --port 4173 --strictPort > preview.log 2>&1 & PV=$!
  trap 'kill $PV 2>/dev/null || true; rm -f preview.log' EXIT
  until curl -sf -m 2 $BASE/app.html > /dev/null; do kill -0 $PV 2>/dev/null || { cat preview.log; exit 1; }; sleep 0.2; done
fi
curl -sf -m 5 "$BASE/app.html" > /dev/null || { echo "nothing is serving $BASE"; exit 1; }
[ "$1" = site ] || node scripts/e2e.mjs "$BASE" shots || BAD=1
[ "$1" = site ] || node scripts/features.mjs "$BASE" shots || BAD=1
if [ -n "$2" ]; then node "$2" "$BASE/index.html" shots/site --reduced --stops 0,4,10,16,22,28,34,40,46,52,60,70,80,90,100; fi
exit ${BAD:-0}
