#!/bin/bash
# Run as the unprivileged fetch account on a clean checkout. The compiler
# is supplied by the operator and never loaded from the checked-out tree.
set -euo pipefail
test "$#" = 2
tool=$1
test "$("$tool" --version)" = '0.25.10'
cd "$2"
test ! -e deploy/.client
"$tool" Platform/web/platform.js --format=esm --platform=browser --target=es2022 \
 --charset=utf8 --minify --bundle --splitting --chunk-names='part-[hash]' \
 '--external:/vendor/*' '--external:/src/*' '--external:/bench/*' \
 --outdir=deploy/.client --metafile=deploy/.client/meta.json --log-level=warning
test -s deploy/.client/platform.js
test -s deploy/.client/meta.json
