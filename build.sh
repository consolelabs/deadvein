#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
top="$PWD"
blood="${BLOOD:-$HOME/.blood/bin/blood}"
mkdir -p .build/src
rsync -a --delete --exclude '.*' src/ .build/src/
for f in package.blood package.lock; do if [ -f "$f" ]; then cp "$f" .build/; fi; done
if [ "${1:-}" = test ]; then
  (cd .build && "$blood" test)
  exec python3 tests/live.py
fi
(cd .build && "$blood" build deadvein.main -o deadvein)
mv .build/deadvein "$top/${1:-deadvein}"
