#!/usr/bin/env bash
# Waits until SonarQube has processed the last analysis, then saves the gate and the measures.
# Needs SONAR_HOST_URL and SONAR_AUTH_TOKEN. It does not judge the result; the pipeline does.
#   bash scripts/ci/sonar-report.sh <output directory>
set -euo pipefail
out=$1
report=.scannerwork/report-task.txt
value() { sed -n "s/^$1=//p" "$report"; }
# The token goes through stdin, so it never shows up in the process list.
get() { printf 'header = "Authorization: Bearer %s"\n' "$SONAR_AUTH_TOKEN" | curl -sSf --max-time 30 -K - "$SONAR_HOST_URL/api/$1"; }

task=$(value ceTaskId)
project=$(value projectKey)
status=PENDING
for _ in $(seq 1 100); do
  status=$(get "ce/task?id=$task" | grep -oE '"status":"[A-Z_]+"' | head -1 | cut -d'"' -f4)
  case $status in
    PENDING | IN_PROGRESS) sleep 3 ;;
    *) break ;;
  esac
done
echo "SonarQube task $task: $status"
[ "$status" = SUCCESS ] || exit 1

get "qualitygates/project_status?projectKey=$project" > "$out/sonar-quality-gate.json"
get "measures/component?component=$project&metricKeys=ncloc,coverage,line_coverage,branch_coverage,bugs,vulnerabilities,code_smells,security_hotspots,duplicated_lines_density,reliability_rating,security_rating,sqale_rating,security_review_rating" > "$out/sonar-measures.json"
cat "$out/sonar-quality-gate.json"
echo
cat "$out/sonar-measures.json"
echo
