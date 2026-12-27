#!/usr/bin/env bash
# Daily commands for the platform. Run them in Cloud Shell, or in any bash with gcloud and kubectl.
#   bash scripts/gcp/platform.sh open        opens the private tunnels to all portals; Ctrl+C closes them
#   bash scripts/gcp/platform.sh status      machines, pods, Argo CD applications and active alerts
#   bash scripts/gcp/platform.sh passwords   saves the portal passwords in your home directory
#   bash scripts/gcp/platform.sh sync [app]  brings Argo CD applications to the state in Git (default: monitoring)
#   bash scripts/gcp/platform.sh pause       stops both machines; all data stays
#   bash scripts/gcp/platform.sh resume      starts them again
set -euo pipefail
project=${PROJECT:-easyshop-gcp-261227} zone=${ZONE:-europe-west1-b}
gc() { gcloud --project "$project" "$@"; }
login() { gc container clusters get-credentials easyshop --zone "$zone" --dns-endpoint >/dev/null 2>&1; }

case "${1:-}" in
open)
  login
  trap 'trap - EXIT INT TERM; kill 0' EXIT INT TERM
  keep() { while :; do "$@" >/dev/null 2>&1 || true; sleep 3; done; }
  # kubectl port-forward can freeze when a browser drops connections. Restart it when the page stops answering.
  forward() { # namespace service ports [scheme]
    local url=${4:-http}://127.0.0.1:${3%%:*}/ pid misses
    while :; do
      kubectl -n "$1" port-forward "svc/$2" "$3" >/dev/null 2>&1 &
      pid=$! misses=0
      sleep 5
      while kill -0 "$pid" 2>/dev/null && [ "$misses" -lt 2 ]; do
        if curl -skm 8 -o /dev/null "$url"; then misses=0; sleep 10; else misses=$((misses + 1)); sleep 1; fi
      done
      kill -9 "$pid" 2>/dev/null || true
      wait "$pid" 2>/dev/null || true
    done
  }
  forward easyshop-gcp app 3400:3000 &
  forward argocd argocd-server 8443:443 https &
  # Cloud Shell's web preview needs plain HTTP, and Argo CD speaks only HTTPS.
  cert=$(mktemp)
  kubectl -n argocd get secret argocd-secret -o jsonpath='{.data.tls\.crt}' | base64 -d > "$cert"
  keep python3 "$(dirname "$0")/argocd-preview.py" "$cert" &
  forward monitoring grafana 3000:80 &
  forward monitoring prom-prometheus 9090:9090 &
  forward monitoring prom-alertmanager 9093:9093 &
  keep gcloud --project "$project" compute ssh easyshop-jenkins --zone "$zone" --tunnel-through-iap --quiet -- \
    -N -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -L 127.0.0.1:8080:127.0.0.1:8080 -L 127.0.0.1:9000:127.0.0.1:9000 &
  cat <<'T'
EasyShop      http://127.0.0.1:3400
Jenkins       http://127.0.0.1:8080    user admin
SonarQube     http://127.0.0.1:9000    user admin
Argo CD       https://127.0.0.1:8443   user admin; in Cloud Shell use port 8081
Grafana       http://127.0.0.1:3000    readable without login
Prometheus    http://127.0.0.1:9090
Alertmanager  http://127.0.0.1:9093
In Cloud Shell use "Web preview > Change port" with these ports. Ctrl+C closes all tunnels.
T
  wait
  ;;
status)
  gc compute instances list --format='table(name,status,machineType.basename(),networkInterfaces[0].networkIP:label=INTERNAL_IP,networkInterfaces[0].accessConfigs[0].natIP:label=PUBLIC_IP)'
  login
  kubectl -n argocd get applications
  kubectl get pods -A --field-selector metadata.namespace!=kube-system | grep -E 'NAMESPACE|easyshop-gcp|argocd|monitoring' || true
  ;;
passwords)
  login; umask 077
  gc compute ssh easyshop-jenkins --zone "$zone" --tunnel-through-iap --quiet --command 'sudo cat /opt/easyshop-sonarqube/admin.pw' > ~/sonarqube-password
  gc compute ssh easyshop-jenkins --zone "$zone" --tunnel-through-iap --quiet --command 'sudo cat /var/lib/jenkins/casc/secrets/ADMIN_PW' > ~/jenkins-password
  kubectl -n monitoring get secret grafana-admin -o jsonpath='{.data.password}' | base64 -d > ~/grafana-password
  kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath='{.data.password}' | base64 -d > ~/argocd-password
  echo "Saved. Show one with: cat ~/jenkins-password (or sonarqube-, grafana-, argocd-)"
  ;;
sync)
  login; shift
  [ $# -gt 0 ] || set -- monitoring-prometheus monitoring-blackbox monitoring-mongodb monitoring-easyshop
  state() { kubectl -n argocd get application "$1" -o jsonpath="{.status.operationState.$2}"; }
  for app in "$@"; do
    kubectl -n argocd annotate application "$app" argocd.argoproj.io/refresh=hard --overwrite >/dev/null; sleep 6
    before=$(state "$app" startedAt)
    # The operator's resource definitions are too large for the normal way of applying them.
    kubectl -n argocd patch application "$app" --type merge -p '{"operation":{"sync":{"syncOptions":["CreateNamespace=true","ServerSideApply=true"]}}}' >/dev/null
    phase=Running
    for _ in $(seq 100); do
      sleep 3
      [ "$(state "$app" startedAt)" = "$before" ] && continue
      phase=$(state "$app" phase)
      case $phase in Succeeded | Failed | Error) break ;; esac
    done
    echo "$app: $phase"
    [ "$phase" = Succeeded ] || { state "$app" message; echo; exit 1; }
  done
  ;;
pause)
  gc container clusters resize easyshop --node-pool main --num-nodes 0 --zone "$zone" --quiet
  gc compute instances stop easyshop-jenkins --zone "$zone"
  ;;
resume)
  gc compute instances start easyshop-jenkins --zone "$zone"
  gc container clusters resize easyshop --node-pool main --num-nodes 1 --zone "$zone" --quiet
  login
  kubectl -n easyshop-gcp rollout status statefulset/mongodb --timeout=10m
  kubectl -n easyshop-gcp rollout status deployment/app --timeout=10m
  ;;
*) sed -n '2,8p' "$0"; exit 1 ;;
esac
