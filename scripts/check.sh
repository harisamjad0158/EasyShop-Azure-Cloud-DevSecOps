#!/usr/bin/env bash
# Rebuilds the image, restarts the shop with its test copy and runs the live tests side by side.
#   bash scripts/check.sh [playwright arguments]
cd "$(dirname "$0")/.." || exit 1
mkdir -p logs
compose="docker compose --env-file .env.test.local -f compose.yaml -f compose.test.yaml"
docker build -q -t easyshop-cloud:dev . && $compose up -d --wait app app-test > logs/up.log 2>&1 || { cat logs/up.log; exit 1; }
export INTEGRATION_BASE_URL=http://127.0.0.1:3301
npx playwright test "$@" > logs/e2e.log 2>&1 & e2e=$!
node --test "tests/integration/*.mjs" > logs/integration.log 2>&1 & integration=$!
wait $integration; a=$?
wait $e2e; b=$?
grep -hE "^ℹ (tests|pass|fail)|✖" logs/integration.log
tail -4 logs/e2e.log
grep -E "^ +(x|✘) " logs/e2e.log
exit $((a + b))
