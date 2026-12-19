#!/bin/bash
set -e
cd "$(dirname "$0")"
OUT="${1:-erp.html}"
JS="src/core.js src/store.js src/sync.js src/ui.js src/pages-main.js src/pages-doc.js src/pages-money.js src/pages-rep.js"
{
  cat src/head.html
  cat src/styles.css
  echo '</style></head><body>'
  cat src/body.html
  echo '<script>'
  cat $JS
  echo '</script></body></html>'
} > "$OUT"
cat $JS > /tmp/erp_check.js
node --check /tmp/erp_check.js && echo "JS_OK $(wc -c < "$OUT") bytes"
