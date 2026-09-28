#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../server"
OUT=$(mktemp)
START=$(date +%s.%N)
set +e
npm test >"$OUT" 2>&1
CODE=$?
set -e
END=$(date +%s.%N)
WALL=$(LC_NUMERIC=C awk "BEGIN {printf \"%.3f\", $END - $START}")
PASS=$(grep -oE "ℹ pass [0-9]+" "$OUT" | tail -1 | grep -oE "[0-9]+" || echo 0)
FAIL=$(grep -oE "ℹ fail [0-9]+" "$OUT" | tail -1 | grep -oE "[0-9]+" || echo 0)
tail -6 "$OUT"
echo "METRIC test_secs=$WALL"
echo "METRIC pass=${PASS:-0}"
echo "METRIC fail=${FAIL:-0}"
rm -f "$OUT"
# correctness gate: suite must be green AND complete (112 tests)
if [ "$CODE" -ne 0 ] || [ "${FAIL:-1}" != "0" ] || [ "${PASS:-0}" != "112" ]; then
  exit 1
fi
