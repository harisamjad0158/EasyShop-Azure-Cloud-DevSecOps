#!/usr/bin/env bash
# Creates the Grafana login and a read-only MongoDB user for the metrics. Never prints a value.
# Safe to run again: it sets new passwords.
set -euo pipefail
kubectl create namespace monitoring --dry-run=client -o yaml | kubectl apply -f - >/dev/null
put() { kubectl -n monitoring create secret generic "$@" --dry-run=client -o yaml | kubectl apply -f - >/dev/null; echo "saved $1"; }
umask 077; dir=$(mktemp -d); trap 'rm -rf "$dir"' EXIT
printf admin > "$dir/user"; openssl rand -hex 16 | tr -d '\n' > "$dir/password"
put grafana-admin --from-file="$dir/user" --from-file="$dir/password"
password=$(openssl rand -hex 32)
kubectl -n easyshop-gcp exec -i mongodb-0 -c mongodb -- mongosh --quiet --norc 'mongodb://127.0.0.1:27017/admin?directConnection=true' >/dev/null <<J
db.auth('root', require('node:fs').readFileSync('/mnt/secrets/root-password', 'utf8').trim());
const user = { pwd: '$password', roles: ['clusterMonitor', { role: 'read', db: 'local' }] };
db.getUser('metrics') ? db.updateUser('metrics', user) : db.createUser({ user: 'metrics', ...user });
J
printf 'mongodb://metrics:%s@mongodb-0.mongodb.easyshop-gcp.svc.cluster.local:27017/admin?directConnection=true' "$password" > "$dir/mongodb-uri"
put mongodb-metrics --from-file="$dir/mongodb-uri"
