#!/bin/sh
# Draws every Home screen from home.py and opens the built app in the same state, then prints how many pixels differ.
# Needs Playwright with Chromium, and Python with Pillow and numpy. Pictures go in out/: -d is drawn, -b is built.
set -e
cd "$(dirname "$0")"
root=$(git rev-parse --show-toplevel)
python3 ../home.py screens
(cd "$root" && npm run build >/dev/null 2>&1
 F=$(ls dist/assets | grep gabarito-latin-wght | head -1)
 echo "@font-face{font-family:Gabarito;font-weight:400 900;src:url(/assets/$F)}" > dist/gab.css)
(cd "$root" && exec node node_modules/vite/bin/vite.js preview --port 4173 --strictPort >/dev/null) & server=$!
trap 'kill $server' EXIT
sleep 3
names=${*:-$(node -p "Object.keys(require('./built.cjs').S).filter((x) => !/^Moved/.test(x)).join(' ')")}
node run.cjs $names
python3 differences.py $names
