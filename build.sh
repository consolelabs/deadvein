#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
blood="${BLOOD:-$HOME/.blood/bin/blood}"
if [ "${1:-}" = test ]; then
  "$blood" test
  exec python3 tests/live.py
fi
"$blood" build deadvein.main -o deadvein
