#!/usr/bin/env bash
# Sends marked test messages through Alertmanager to Slack. It touches no pod, no pipeline and no database.
# Keep "platform.sh open" running, because Alertmanager is reached through the tunnel.
#   bash scripts/gcp/test-slack.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
export ALERTMANAGER=http://127.0.0.1:9093 TEST=true
run=$(date +%H%M%S)

sent() { curl -fsS "$ALERTMANAGER/metrics" | awk '/^alertmanager_notifications_total\{.*slack/ {n += $NF} END {print n + 0}'; return 0; }
failed() { curl -fsS "$ALERTMANAGER/metrics" | awk '/^alertmanager_notifications_failed_total\{.*slack/ {n += $NF} END {print n + 0}'; return 0; }

# alert <name> <severity> <source> <text> [end time]
alert() {
  local name=$1 severity=$2 source=$3 text=$4 end=${5:-}
  jq -n --arg n "$name" --arg s "$severity" --arg o "$source" --arg t "$text" --arg r "$run" --arg e "$end" '[{
      labels: {alertname: $n, severity: $s, source: $o, test: "true", run: $r},
      annotations: {summary: $t}} + (if $e == "" then {} else {endsAt: $e} end)]' |
    curl -fsS -H 'content-type: application/json' --data-binary @- "$ALERTMANAGER/api/v2/alerts"
  return 0
}

pipeline() {
  local result=$1 previous=$2 build=$3 gate=$4 leaks=$5
  local dir; dir=$(mktemp -d)
  echo '<testsuites name="test" tests="10" failures="0">' > "$dir/unit-tests.xml"
  echo "$leaks" > "$dir/gitleaks.json"
  printf '{"projectStatus":{"status":"%s"}}' "$gate" > "$dir/sonar-quality-gate.json"
  [[ "$gate" == OK ]] && echo '{"Results":[]}' > "$dir/trivy-image.json"
  RESULT=$result PREVIOUS_RESULT=$previous BUILD_NUMBER=$build GIT_SHA=$(git rev-parse HEAD) BUILD_URL=http://127.0.0.1:8080/ \
    bash scripts/ci/notify.sh "$dir"
  rm -r "$dir"
  return 0
}

expect() {
  local text=$1 before=$2 want=$3 now
  now=$(sent)
  if [[ $((now - before)) -eq $want ]]; then echo "OK    $text: $want message(s)"; else echo "FAIL  $text: $((now - before)) instead of $want"; fi
  return 0
}

errors=$(failed)
n=$(sent); pipeline FAILURE SUCCESS "test-$run-1" ERROR '[]'; sleep 15; expect 'pipeline failed at the quality gate' "$n" 1
n=$(sent); pipeline SUCCESS FAILURE "test-$run-2" OK '[]'; sleep 15; expect 'pipeline passed again' "$n" 1

n=$(sent)
alert TestWarning warning 'Argo CD' 'Test of a warning. The cluster is fine.'
alert TestCritical critical MongoDB 'Test of a critical alert. The database is fine.'
sleep 45; expect 'warning and critical' "$n" 2

n=$(sent)
for _ in 1 2 3 4 5; do alert TestCritical critical MongoDB 'Test of a critical alert. The database is fine.'; done
sleep 75; expect 'the same alert five more times' "$n" 0

n=$(sent); end=$(date -u +%FT%TZ)
alert TestWarning warning 'Argo CD' 'Test of a warning. The cluster is fine.' "$end"
alert TestCritical critical MongoDB 'Test of a critical alert. The database is fine.' "$end"
sleep 90; expect 'both solved' "$n" 2
echo "Failed deliveries: $(($(failed) - errors))"
