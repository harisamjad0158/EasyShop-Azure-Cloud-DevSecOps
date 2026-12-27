#!/usr/bin/env bash
# Connects Alertmanager to Slack. Asks for the webhook address, does not show it and never writes it to Git.
#   bash scripts/gcp/set-slack-webhook.sh
set -euo pipefail
read -rsp 'Paste the Slack webhook address and press Enter (it stays hidden): ' url; echo
[[ $url =~ ^https://hooks\.slack\.com/services/[A-Za-z0-9/]+$ ]] || { echo 'This is not a Slack webhook address. Nothing was changed.' >&2; exit 1; }
printf %s "$url" | kubectl -n monitoring create secret generic alertmanager-slack --from-file=url=/dev/stdin --dry-run=client -o yaml | kubectl apply -f -
bash "$(dirname "$0")/platform.sh" sync monitoring-prometheus
kubectl -n monitoring rollout status statefulset/alertmanager-prom-alertmanager --timeout=3m
