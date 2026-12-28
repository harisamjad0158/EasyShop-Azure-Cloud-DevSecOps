#!/usr/bin/env bash
# Sends the result of a pipeline run to Slack through Alertmanager. The Slack address stays in the cluster.
# Needs RESULT, PREVIOUS_RESULT, BUILD_NUMBER, GIT_SHA and BUILD_URL. Jenkins sets them.
#   bash scripts/ci/notify.sh <report directory>
# For a test: ALERTMANAGER=http://127.0.0.1:9093 TEST=true
set -euo pipefail
dir=$1

# Prints what a check found, or "not reached" when the run stopped before it.
count() {
  local filter=$1; shift
  local files=() file
  for file in "$@"; do [[ -s "$file" ]] && files+=("$file"); done
  if [[ ${#files[@]} -eq 0 ]]; then echo 'not reached'; return 0; fi
  jq -s "$filter" "${files[@]}"
  return 0
}

tests='not reached'
if [[ -s "$dir/unit-tests.xml" ]]; then
  head=$(grep -m1 -o '<testsuites[^>]*>' "$dir/unit-tests.xml")
  number() { local name=$1; sed -E "s/.* $name=\"([0-9]+)\".*/\1/" <<<"$head"; return 0; }
  tests="$(number tests) run, $(number failures) failed"
fi
leaks=$(count 'map(length) | add' "$dir/gitleaks.json")
gate=$(count '.[0].projectStatus.status' "$dir/sonar-quality-gate.json" | tr -d '"')
findings=$(count '[.[].Results[]? | (.Vulnerabilities[]?, .Secrets[]?, .Misconfigurations[]?)] | length' \
  "$dir"/trivy-image.json "$dir"/trivy-source.json "$dir"/trivy-config-*.json)
image='not published'
[[ -s "$dir/published-image.txt" ]] && image=published
[[ -s "$dir/deployed-pods.txt" ]] && image='published and deployed'

case "$RESULT" in
  SUCCESS) state=passed severity=status; [[ "$PREVIOUS_RESULT" == FAILURE ]] && state='passed again' ;;
  ABORTED) state=stopped severity=warning ;;
  *) state=failed severity=critical ;;
esac

if [[ -z "${ALERTMANAGER:-}" ]]; then
  KUBECONFIG=$(mktemp); export KUBECONFIG
  trap 'rm -f "$KUBECONFIG"' EXIT
  gcloud container clusters get-credentials easyshop --project "$GCP_PROJECT_ID" --zone "$GCP_REGION-b" --dns-endpoint 2>/dev/null
  ALERTMANAGER="http://$(kubectl -n monitoring get endpoints prom-alertmanager -o jsonpath='{.subsets[0].addresses[0].ip}'):9093"
fi

jq -n --arg state "$state" --arg severity "$severity" --arg build "#$BUILD_NUMBER" --arg commit "${GIT_SHA:0:12}" \
  --arg link "${BUILD_URL:-http://127.0.0.1:8080/}" --arg test "${TEST:-}" \
  --arg text "Unit tests: $tests
Gitleaks, secrets: $leaks
SonarQube quality gate: $gate
Trivy, HIGH and CRITICAL: $findings
Image: $image" '[{
    labels: ({alertname: "Pipeline", event: "pipeline", source: "Jenkins", severity: $severity, build: $build}
      + (if $test == "" then {} else {test: $test} end)),
    annotations: {title: "Pipeline \($build) \($state)", summary: $text, commit: $commit, dashboard: $link}
  }]' | curl -fsS -m 10 -H 'content-type: application/json' --data-binary @- "$ALERTMANAGER/api/v2/alerts"
echo "Slack notice sent: $state"
