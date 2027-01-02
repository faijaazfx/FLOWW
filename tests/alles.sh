#!/bin/bash
# Alle controles, in delen naast elkaar (hooguit 4 tegelijk). Gebruik: python3 -m http.server 8767 &  bash tests/alles.sh
cd "$(dirname "$0")/.." || exit 1
LOG=$(mktemp -d); node tests/geheim.mjs || exit 1
een() { TAAL=${1%%:*} DEEL=${1##*:} node tests/smoke.mjs > "$2/$1.log" 2>&1; c=$?; echo "$1: $([ $c = 0 ] && echo goed || echo FOUT)"; exit $c; }
export -f een
printf '%s\n' nl:app en:app nl:standen en:standen nl:aanval nl:schermen en:schermen | xargs -P 4 -I{} bash -c 'een {} '"$LOG"; uit=$?
if [ $uit != 0 ]; then grep -hv "^✓" "$LOG"/*.log; exit 1; fi
echo "Alles goed"
