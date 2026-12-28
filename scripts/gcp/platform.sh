#!/usr/bin/env bash
# Daily commands for the platform. Run them in Cloud Shell, or in any bash with gcloud and kubectl.
#   bash scripts/gcp/platform.sh open        opens the private tunnels to all portals; Ctrl+C closes them
#   bash scripts/gcp/platform.sh status      machines, pods, Argo CD applications and active alerts
#   bash scripts/gcp/platform.sh passwords   saves the portal passwords in your home directory
#   bash scripts/gcp/platform.sh sync [app]  brings Argo CD applications to the state in Git (default: monitoring)
#   bash scripts/gcp/platform.sh address     allows sign-in and orders from this Cloud Shell's web preview
#   bash scripts/gcp/platform.sh pause       stops both machines; all data stays
#   bash scripts/gcp/platform.sh resume      starts them again
set -euo pipefail
project=${PROJECT:-easyshop-gcp-261227} zone=${ZONE:-europe-west1-b}
gc() { gcloud --project "$project" "$@"; }
login() { gc container clusters get-credentials easyshop --zone "$zone" --dns-endpoint >/dev/null 2>&1; }

# Sends a message to Slack through Alertmanager: notify <name> <title> <text>
notify() {
  local ip
  ip=$(kubectl -n monitoring get endpoints prom-alertmanager -o jsonpath='{.subsets[0].addresses[0].ip}' 2>/dev/null)
  printf '[{"labels":{"alertname":"%s","severity":"status"},"annotations":{"title":"%s","summary":"%s"}}]' "$1" "$2" "$3" |
    gc compute ssh easyshop-jenkins --zone "$zone" --tunnel-through-iap --quiet --command \
      "curl -fsS -m 10 -H 'content-type: application/json' --data-binary @- http://$ip:9093/api/v2/alerts" 2>/dev/null
}

case "${1:-}" in
open)
  login
  trap 'trap - EXIT INT TERM; kill 0' EXIT INT TERM
  keep() { while :; do "$@" >/dev/null 2>&1 || true; sleep 3; done; }
  # Google's tunnel is slow without NumPy (https://cloud.google.com/iap/docs/using-tcp-forwarding).
  python=$(gcloud info --format='value(basic.python_location)' 2>/dev/null)
  "$python" -c 'import numpy' 2>/dev/null || "$python" -m pip install --user --break-system-packages -q numpy >/dev/null 2>&1 || true
  export CLOUDSDK_PYTHON_SITEPACKAGES=1
  # One SSH connection through the Jenkins VM carries all portals. "kubectl port-forward" is not used, because it
  # often stops in the middle of a large page. Pods get a new address when they restart, so compare every few seconds.
  portals() {
    local list port ns svc target ips changed pid='' args
    declare -A now
    list='3400 easyshop-gcp app 3000
8443 argocd argocd-server 8080
3000 monitoring grafana 3000
9090 monitoring prom-prometheus 9090
9093 monitoring prom-alertmanager 9093'
    while :; do
      changed='' args=()
      while read -r port ns svc target; do
        ips=$(kubectl -n "$ns" get endpoints "$svc" -o jsonpath='{.subsets[*].addresses[*].ip}' 2>/dev/null </dev/null || true)
        if [ -n "$ips" ] && [[ " $ips " != *" ${now[$port]:-none} "* ]]; then
          now[$port]=${ips%% *} changed=yes
        fi
        [ -z "${now[$port]:-}" ] || args+=(-L "127.0.0.1:$port:${now[$port]}:$target")
      done <<<"$list"
      if [ -n "$changed" ] || ! kill -0 "$pid" 2>/dev/null; then
        [ -z "$pid" ] || { pkill -P "$pid"; kill "$pid"; wait "$pid"; } 2>/dev/null || true
        gcloud --project "$project" compute ssh easyshop-jenkins --zone "$zone" --tunnel-through-iap --quiet -- \
          -N -o ServerAliveInterval=15 -o ServerAliveCountMax=3 -L 127.0.0.1:8080:127.0.0.1:8080 -L 127.0.0.1:9000:127.0.0.1:9000 \
          "${args[@]}" >/dev/null 2>&1 &
        pid=$!
      fi
      sleep 5
    done
  }
  portals &
  # Cloud Shell's web preview needs plain HTTP, and Argo CD speaks only HTTPS.
  cert=$(mktemp)
  kubectl -n argocd get secret argocd-secret -o jsonpath='{.data.tls\.crt}' | base64 -d > "$cert"
  keep python3 "$(dirname "$0")/argocd-preview.py" "$cert" &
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
    kubectl -n argocd patch application "$app" --type merge -p '{"operation":{"sync":{"syncOptions":["CreateNamespace=true","ServerSideApply=true","RespectIgnoreDifferences=true"]}}}' >/dev/null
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
address)
  [ -n "${WEB_HOST:-}" ] || { echo 'Only needed in Cloud Shell. On your own computer http://127.0.0.1:3400 already works.' >&2; exit 1; }
  login
  # The shop refuses orders and sign-ins that come from an address it does not know. This address is personal, so it is
  # kept in the Argo CD application and not in Git.
  kubectl -n argocd patch application easyshop-app --type merge -p "$(jq -n --arg url "https://3400-$WEB_HOST" '{spec:{source:{kustomize:{patches:[{
    target:{kind:"Deployment",name:"app"},
    patch:([{op:"replace",path:"/spec/template/spec/containers/0/env/0/value",value:$url}]|tojson)}]}}}}')" >/dev/null
  bash "$0" sync easyshop-app
  kubectl -n easyshop-gcp rollout status deployment/app --timeout=5m
  ;;
pause)
  login
  notify EasyShopPaused 'EasyShop is paused' 'Switched off on purpose. Slack stays silent until it is resumed.' && sleep 20 || echo 'Slack was not told.' >&2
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
*) sed -n '2,9p' "$0"; exit 1 ;;
esac
