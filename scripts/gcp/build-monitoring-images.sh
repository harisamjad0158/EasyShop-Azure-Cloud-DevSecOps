#!/usr/bin/env bash
# Builds the monitoring images, scans them and, with --push, publishes them to the private registry.
# Nothing is published unless every image has 0 HIGH and 0 CRITICAL findings.
# Run on the Jenkins VM, in a copy of this repository:
#   sudo bash scripts/gcp/build-monitoring-images.sh [--push]
set -euo pipefail
cd "$(dirname "$0")/../.."

project=${GCP_PROJECT_ID:-easyshop-gcp-261227}
region=${GCP_REGION:-europe-west1}
host=$region-docker.pkg.dev
registry=$host/$project/easyshop
export TRIVY_CACHE_DIR=${TRIVY_CACHE_DIR:-/root/.cache/trivy}

# build target = image name : tag
images=(
  prometheus:v3.17.0-r1
  alertmanager:v0.35.1-r1
  node-exporter:v1.13.1-r1
  blackbox-exporter:v0.30.0-r1
  mongodb-exporter:v0.56.0-r1
  grafana:13.4.1-r1
)

for image in "${images[@]}"; do
  echo "Building $image"
  docker build --quiet --target "${image%%:*}" --tag "$registry/$image" infrastructure/monitoring-images
done

bad=0
for image in "${images[@]}"; do
  if trivy image --quiet --severity HIGH,CRITICAL --exit-code 1 "$registry/$image"; then
    echo "OK, 0 HIGH and CRITICAL: $image"
  else
    echo "FINDINGS OR SCAN ERROR: $image"
    bad=1
  fi
done
[ "$bad" = 0 ] || { echo 'Nothing was published.'; exit 1; }

[ "${1:-}" = --push ] || { echo 'Clean. Add --push to publish.'; exit 0; }
export DOCKER_CONFIG=$(mktemp -d)
trap 'rm -r "$DOCKER_CONFIG"' EXIT
gcloud auth print-access-token | docker login "https://$host" --username oauth2accesstoken --password-stdin
for image in "${images[@]}"; do
  docker push --quiet "$registry/$image"
  docker inspect --format '{{index .RepoDigests 0}}' "$registry/$image"
done
