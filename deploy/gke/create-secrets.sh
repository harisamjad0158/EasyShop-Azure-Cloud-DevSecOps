#!/usr/bin/env bash
# Adds the first value to the five Secret Manager secrets that Terraform created.
# Never prints or overwrites a value.
#   bash deploy/gke/create-secrets.sh <project id>
set -euo pipefail
project=$1
umask 077
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT

for name in jwt-secret mongodb-uri mongodb-root-password mongodb-app-password mongodb-keyfile; do
  versions=$(gcloud secrets versions list "easyshop-$name" --project "$project" --format 'value(name)')
  if [ -n "$versions" ]; then
    echo "easyshop-$name already has a value. Nothing was changed." >&2
    exit 1
  fi
done

app_password=$(openssl rand -hex 32)
openssl rand -hex 48 | tr -d '\r\n' > "$dir/jwt-secret"
openssl rand -hex 32 | tr -d '\r\n' > "$dir/mongodb-root-password"
openssl rand -base64 756 | tr -d '\r\n' > "$dir/mongodb-keyfile"
printf %s "$app_password" > "$dir/mongodb-app-password"
printf 'mongodb://easyshop:%s@mongodb-0.mongodb.easyshop-gcp.svc.cluster.local:27017/easyshop?replicaSet=rs0&authSource=easyshop' "$app_password" > "$dir/mongodb-uri"

for file in "$dir"/*; do
  name=easyshop-$(basename "$file")
  gcloud secrets versions add "$name" --project "$project" --data-file "$file" --quiet > /dev/null 2>&1
  echo "added $name"
done
