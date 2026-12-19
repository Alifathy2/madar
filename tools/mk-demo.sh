#!/bin/bash
cd "$(dirname "$0")/.."
python3 - <<'PY'
s=open('erp.html').read(); seed=open('tools/seed.html').read()
open('/tmp/demo.html','w').write(s.replace('</body>',seed+'</body>'))
PY
