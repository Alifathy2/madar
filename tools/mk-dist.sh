#!/bin/bash
set -e
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist
python3 - <<'PY'
s=open('erp.html').read()
head='<link rel="manifest" href="./manifest.webmanifest">\n<link rel="apple-touch-icon" href="./icon.svg">'
s=s.replace('</head>', head+'\n</head>')
sw='<script>if("serviceWorker" in navigator && (location.protocol==="https:" || location.hostname==="localhost" || location.hostname==="127.0.0.1")){navigator.serviceWorker.register("./sw.js").catch(function(){})}</script>\n'
s=s.replace('</body>', sw+'</body>')
open('dist/index.html','w').write(s)
PY
cp sw.js dist/sw.js
cp manifest.webmanifest dist/manifest.webmanifest
cp icon.svg dist/icon.svg
echo "dist ready: $(du -sh dist | cut -f1)"
